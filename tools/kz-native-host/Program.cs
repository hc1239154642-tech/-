using System.Buffers.Binary;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Windows.Automation;

namespace JingSou.KzNativeHost;

internal static class Program
{
    private const int MaxMessageBytes = 1_048_576;
    private const int MaxImageBytes = 40 * 1024 * 1024;
    private const int MaxChunkBytes = 192 * 1024;
    private const int DefaultTtlMs = 120_000;
    private const int MaxTtlMs = 120_000;
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
    private static readonly Dictionary<string, UploadSession> Sessions = new(StringComparer.Ordinal);
    private static string EnsureSafeTempRoot() =>
        ResolveSafeTempRoot(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData));

    public sealed record Request(
        string? RequestId, string? Command, string? SessionId, string? TaskId,
        int? TabId, string? DocumentId, string? Url, string? FileName,
        string? Mime, int? ByteLength, string? Sha256, int? TtlMs,
        int? ChunkIndex, int? ChunkCount, string? Data);
    private sealed record Reply(string RequestId, bool Ok, string Code, string? SessionId = null,
        int? ReceivedBytes = null, string? Sha256 = null, bool? Selected = null);
    private sealed record UploadSession(string Id, string TaskId, int TabId, string DocumentId,
        string Url, string FileName, string Mime, int ByteLength, string Sha256,
        int TtlMs, DateTimeOffset ExpiresAt, string PartPath, string FinalPath,
        FileStream Stream, IncrementalHash Hash, int NextChunk, int ReceivedBytes, bool Finalized, bool DialogArmed, int[] ExistingDialogHandles);

    [STAThread]
    private static int Main(string[] args)
    {
        try
        {
            CleanupExpiredFiles(EnsureSafeTempRoot());
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine(SafeCode(ex));
            return 2;
        }
        if (args.Contains("--self-test", StringComparer.Ordinal))
        {
            RunSelfTest();
            Console.WriteLine("PASS KZ native host self-test: URL fence, byte/chunk bounds, TTL bounds, filename normalization, exact task/tab/document/URL binding, safe temp-root and cleanup scope");
            return 0;
        }

        try
        {
            var input = Console.OpenStandardInput();
            var output = Console.OpenStandardOutput();
            while (true)
            {
                var header = ReadExact(input, 4);
                if (header is null) break;
                var length = BinaryPrimitives.ReadInt32LittleEndian(header);
                if (length is <= 0 or > MaxMessageBytes)
                    throw new InvalidDataException("NATIVE_MESSAGE_LENGTH_INVALID");
                var body = ReadExact(input, length)
                    ?? throw new EndOfStreamException("NATIVE_MESSAGE_TRUNCATED");
                Reply reply;
                Request? request = null;
                try
                {
                    request = JsonSerializer.Deserialize<Request>(body, JsonOptions)
                        ?? throw new InvalidDataException("NATIVE_REQUEST_INVALID");
                    reply = Handle(request);
                    reply = reply with { RequestId = request.RequestId ?? "" };
                }
                catch (Exception ex)
                {
                    // Preserve request correlation for fail-closed protocol errors so the
                    // caller can distinguish a rejected command from a desynchronized stream.
                    reply = new Reply(request?.RequestId ?? "", false, SafeCode(ex));
                }
                WriteReply(output, reply);
            }
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine(SafeCode(ex));
            return 2;
        }
        finally
        {
            foreach (var session in Sessions.Values.ToArray()) DisposeSession(session, deleteFiles: true);
        }
        return 0;
    }

    private static Reply Handle(Request r)
    {
        CleanupExpiredSessions();
        return r.Command switch
        {
            "begin" => Begin(r),
            "chunk" => Chunk(r),
            "finalize" => FinalizeUpload(r),
            "arm" => Arm(r),
            "select" => Select(r),
            "ack" => Ack(r),
            "cancel" => Cancel(r),
            _ => new Reply(r.RequestId ?? "", false, "NATIVE_COMMAND_UNSUPPORTED")
        };
    }

    private static Reply Begin(Request r)
    {
        if (!Guid.TryParse(r.TaskId, out _) || r.TabId is null or < 0 ||
            string.IsNullOrWhiteSpace(r.DocumentId) || r.DocumentId.Length > 160 ||
            !IsKzHomeUrl(r.Url) || r.ByteLength is null or <= 0 or > MaxImageBytes ||
            !Regex.IsMatch(r.Sha256 ?? "", "^[a-fA-F0-9]{64}$") ||
            !Regex.IsMatch(r.Mime ?? "", "^image/(png|jpeg|webp|gif|avif)$", RegexOptions.IgnoreCase))
            return new Reply(r.RequestId ?? "", false, "NATIVE_BEGIN_INVALID");
        var ttl = r.TtlMs ?? DefaultTtlMs;
        if (!TtlValid(ttl)) return new Reply(r.RequestId ?? "", false, "NATIVE_TTL_INVALID");
        var id = Guid.NewGuid().ToString("N");
        var safeName = SafeFileName(r.FileName);
        var tempRoot = EnsureSafeTempRoot();
        var part = Path.Combine(tempRoot, id + ".part");
        var final = Path.Combine(tempRoot, id + ExtensionFor(r.Mime!));
        var stream = new FileStream(part, FileMode.CreateNew, FileAccess.Write, FileShare.None,
            64 * 1024, FileOptions.SequentialScan);
        var session = new UploadSession(id, r.TaskId!, r.TabId.Value, r.DocumentId!, r.Url!,
            safeName, r.Mime!, r.ByteLength.Value, r.Sha256!.ToLowerInvariant(), ttl,
            DateTimeOffset.UtcNow.AddMilliseconds(ttl), part, final, stream,
            IncrementalHash.CreateHash(HashAlgorithmName.SHA256), 0, 0, false, false, Array.Empty<int>());
        Sessions.Add(id, session);
        return new Reply(r.RequestId ?? "", true, "NATIVE_SESSION_STARTED", id, 0);
    }

    private static Reply Chunk(Request r)
    {
        var s = RequireSession(r);
        if (s.Finalized || r.ChunkIndex != s.NextChunk || r.ChunkCount is null or <= 0 ||
            string.IsNullOrWhiteSpace(r.Data)) return new Reply(r.RequestId ?? "", false, "NATIVE_CHUNK_ORDER_INVALID", s.Id);
        byte[] bytes;
        try { bytes = Convert.FromBase64String(r.Data); }
        catch { return new Reply(r.RequestId ?? "", false, "NATIVE_CHUNK_BASE64_INVALID", s.Id); }
        var expectedChunkCount = ChunkCount(s.ByteLength);
        var expectedChunkLength = Math.Min(MaxChunkBytes, s.ByteLength - s.ReceivedBytes);
        if (r.ChunkCount != expectedChunkCount || bytes.Length != expectedChunkLength ||
            s.ReceivedBytes + bytes.Length > s.ByteLength)
            return new Reply(r.RequestId ?? "", false, "NATIVE_CHUNK_SIZE_INVALID", s.Id);
        s.Stream.Write(bytes);
        s.Hash.AppendData(bytes);
        var updated = s with { NextChunk = s.NextChunk + 1, ReceivedBytes = s.ReceivedBytes + bytes.Length };
        Sessions[s.Id] = updated;
        return new Reply(r.RequestId ?? "", true, "NATIVE_CHUNK_ACCEPTED", s.Id, updated.ReceivedBytes);
    }

    private static Reply FinalizeUpload(Request r)
    {
        var s = RequireSession(r);
        if (s.Finalized || s.ReceivedBytes != s.ByteLength)
            return new Reply(r.RequestId ?? "", false, "NATIVE_BYTE_LENGTH_MISMATCH", s.Id, s.ReceivedBytes);
        s.Stream.Flush(true);
        s.Stream.Dispose();
        var actual = Convert.ToHexString(s.Hash.GetHashAndReset()).ToLowerInvariant();
        s.Hash.Dispose();
        if (!CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(actual), Encoding.ASCII.GetBytes(s.Sha256)) ||
            !HasExpectedImageSignature(s.PartPath, s.Mime))
        {
            DisposeSession(s, true);
            Sessions.Remove(s.Id);
            return new Reply(r.RequestId ?? "", false, "NATIVE_IMAGE_INTEGRITY_MISMATCH", s.Id, s.ReceivedBytes, actual);
        }
        File.Move(s.PartPath, s.FinalPath, false);
        var finalized = s with { Finalized = true };
        Sessions[s.Id] = finalized;
        return new Reply(r.RequestId ?? "", true, "NATIVE_IMAGE_VERIFIED", s.Id, s.ReceivedBytes, actual);
    }

    private static Reply Arm(Request r)
    {
        var s = RequireSession(r);
        if (!s.Finalized || !File.Exists(s.FinalPath))
            return new Reply(r.RequestId ?? "", false, "NATIVE_SESSION_NOT_FINALIZED", s.Id);
        Sessions[s.Id] = s with { DialogArmed = false };
        var snapshot = ChromeFileDialog.SnapshotCurrentDialogHandles();
        if (!snapshot.Ok)
            return new Reply(r.RequestId ?? "", false, snapshot.Code, s.Id, s.ReceivedBytes, s.Sha256);
        Sessions[s.Id] = s with { ExistingDialogHandles = snapshot.Handles, DialogArmed = true };
        return new Reply(r.RequestId ?? "", true, "NATIVE_SESSION_ARMED", s.Id, s.ReceivedBytes, s.Sha256);
    }

    private static Reply Select(Request r)
    {
        var s = RequireSession(r);
        if (!s.Finalized || !File.Exists(s.FinalPath) || DateTimeOffset.UtcNow >= s.ExpiresAt)
            return new Reply(r.RequestId ?? "", false, "NATIVE_FILE_EXPIRED", s.Id);
        if (!s.DialogArmed)
            return new Reply(r.RequestId ?? "", false, "NATIVE_SESSION_NOT_ARMED", s.Id);
        // Consume the one-shot dialog authorization before touching UIA. A duplicate
        // select request must re-arm against a fresh dialog snapshot.
        Sessions[s.Id] = ConsumeDialogArm(s);
        s = Sessions[s.Id];
        var result = ChromeFileDialog.SelectUnique(s.FinalPath, TimeSpan.FromSeconds(15), s.ExistingDialogHandles);
        if (!result.Ok) return new Reply(r.RequestId ?? "", false, result.Code, s.Id, s.ReceivedBytes, s.Sha256);
        return new Reply(r.RequestId ?? "", true, "NATIVE_PICKER_SELECTION_ISSUED", s.Id,
            s.ReceivedBytes, s.Sha256, true);
    }

    private static Reply Ack(Request r)
    {
        var s = RequireSession(r);
        DisposeSession(s, true);
        Sessions.Remove(s.Id);
        return new Reply(r.RequestId ?? "", true, "NATIVE_SESSION_ACKNOWLEDGED", s.Id);
    }

    private static Reply Cancel(Request r)
    {
        if (r.SessionId is not null && Sessions.TryGetValue(r.SessionId, out var s))
        {
            EnsureIdentity(r, s);
            DisposeSession(s, true);
            Sessions.Remove(s.Id);
        }
        return new Reply(r.RequestId ?? "", true, "NATIVE_SESSION_CANCELLED", r.SessionId);
    }

    private static UploadSession RequireSession(Request r)
    {
        if (string.IsNullOrWhiteSpace(r.SessionId) || !Sessions.TryGetValue(r.SessionId, out var s))
            throw new InvalidDataException("NATIVE_SESSION_NOT_FOUND");
        EnsureIdentity(r, s);
        if (DateTimeOffset.UtcNow >= s.ExpiresAt) throw new InvalidDataException("NATIVE_SESSION_EXPIRED");
        return s;
    }

    private static UploadSession ConsumeDialogArm(UploadSession session) =>
        session with { DialogArmed = false };

    private static bool IdentityMatches(Request r, UploadSession s) =>
        r.TaskId == s.TaskId && r.TabId == s.TabId && r.DocumentId == s.DocumentId &&
        r.Url == s.Url && r.SessionId == s.Id;

    private static void EnsureIdentity(Request r, UploadSession s)
    {
        if (!IdentityMatches(r, s)) throw new InvalidDataException("NATIVE_IDENTITY_MISMATCH");
    }

    private static void RunSelfTest()
    {
        static void Check(bool value, string code) { if (!value) throw new InvalidOperationException(code); }
        Check(IsKzHomeUrl("https://yandex.kz/") && IsKzHomeUrl("https://yandex.kz/?source=tabbar"), "SELFTEST_KZ_HOME");
        Check(!IsKzHomeUrl("https://yandex.kz/images/"), "SELFTEST_IMAGES_PATH");
        Check(!IsKzHomeUrl("https://yandex.kz/?q=x"), "SELFTEST_QUERY");
        Check(!IsKzHomeUrl("https://yandex.com/"), "SELFTEST_WRONG_HOST");
        Check(SafeFileName("../../test image.png") == "test_image.png", "SELFTEST_FILENAME");
        Check(ChunkCount(MaxImageBytes) == (MaxImageBytes + MaxChunkBytes - 1) / MaxChunkBytes, "SELFTEST_CHUNK_COUNT");
        Check(TtlValid(30_000) && TtlValid(MaxTtlMs) && !TtlValid(29_999) && !TtlValid(MaxTtlMs + 1), "SELFTEST_TTL");
        Check(ChromeFileDialog.ClassifyDialogCandidate(123, "Open", new[] { 123 }) == "NATIVE_DIALOG_PREEXISTING", "SELFTEST_DIALOG_PREEXISTING");
        Check(ChromeFileDialog.ClassifyDialogCandidate(124, "Open", new[] { 123 }) == "NATIVE_DIALOG_READY", "SELFTEST_DIALOG_NEW");
        Check(ChromeFileDialog.ClassifyDialogCandidate(124, "Settings", new[] { 123 }) == "NATIVE_DIALOG_UNRECOGNIZED", "SELFTEST_DIALOG_UNRECOGNIZED");
        var now = DateTimeOffset.UtcNow;
        var session = new UploadSession("sid", "task", 7, "doc", "https://yandex.kz/", "a.png",
            "image/png", 1, new string('a', 64), 30_000, now.AddSeconds(30), "part", "final",
            Stream.Null as FileStream ?? new FileStream(Path.GetTempFileName(), FileMode.Open, FileAccess.ReadWrite),
            IncrementalHash.CreateHash(HashAlgorithmName.SHA256), 0, 0, false, false, Array.Empty<int>());
        var exact = new Request("r", "chunk", "sid", "task", 7, "doc", "https://yandex.kz/", null, null, null, null, null, 0, 1, "AA==");
        var changed = exact with { TabId = 8 };
        Check(IdentityMatches(exact, session), "SELFTEST_IDENTITY_EXACT");
        Check(!IdentityMatches(changed, session), "SELFTEST_IDENTITY_TAB");
        var armedSession = session with { DialogArmed = true };
        Check(!ConsumeDialogArm(armedSession).DialogArmed && !ConsumeDialogArm(armedSession).DialogArmed,
            "SELFTEST_DIALOG_ARM_ONE_SHOT");
        var tempPath = session.Stream.Name;
        session.Stream.Dispose(); session.Hash.Dispose();
        try { File.Delete(tempPath); } catch { }

        var cleanupRoot = Path.Combine(Path.GetTempPath(), "jingsou-native-selftest-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(cleanupRoot);
        try
        {
            var ownedStale = Path.Combine(cleanupRoot, Guid.NewGuid().ToString("N") + ".part");
            var unrelatedStale = Path.Combine(cleanupRoot, "unrelated-user-data.txt");
            File.WriteAllText(ownedStale, "owned");
            File.WriteAllText(unrelatedStale, "unrelated");
            var staleTime = DateTime.UtcNow.AddMinutes(-5);
            File.SetLastWriteTimeUtc(ownedStale, staleTime);
            File.SetLastWriteTimeUtc(unrelatedStale, staleTime);
            CleanupExpiredFiles(cleanupRoot);
            Check(!File.Exists(ownedStale) && File.Exists(unrelatedStale), "SELFTEST_TEMP_CLEANUP_SCOPE");
            var resolved = ResolveSafeTempRoot(cleanupRoot);
            Check(resolved.EndsWith(Path.Combine("JingSou", "NativeHost", "Temp"), StringComparison.OrdinalIgnoreCase), "SELFTEST_TEMP_ROOT_LAYOUT");
        }
        finally { try { Directory.Delete(cleanupRoot, true); } catch { } }

        static void CreateJunction(string link, string target)
        {
            Directory.CreateDirectory(target);
            var start = new ProcessStartInfo("cmd.exe") { UseShellExecute = false, CreateNoWindow = true };
            start.ArgumentList.Add("/c"); start.ArgumentList.Add("mklink"); start.ArgumentList.Add("/J");
            start.ArgumentList.Add(link); start.ArgumentList.Add(target);
            using var process = Process.Start(start) ?? throw new InvalidOperationException("SELFTEST_JUNCTION_PROCESS");
            process.WaitForExit();
            if (process.ExitCode != 0) throw new InvalidOperationException("SELFTEST_JUNCTION_CREATE");
        }
        static bool RejectsReparseRoot(string path)
        {
            try { ResolveSafeTempRoot(path); return false; }
            catch (InvalidDataException ex) { return ex.Message == "NATIVE_TEMP_PATH_REPARSE_POINT"; }
        }
        var reparseRoot = Path.Combine(Path.GetTempPath(), "jingsou-native-reparse-" + Guid.NewGuid().ToString("N"));
        var reparseTarget = reparseRoot + "-target";
        Directory.CreateDirectory(reparseRoot);
        var firstJunction = Path.Combine(reparseRoot, "JingSou");
        try
        {
            CreateJunction(firstJunction, reparseTarget);
            Check(RejectsReparseRoot(reparseRoot), "SELFTEST_TEMP_REPARSE_ROOT");
        }
        finally
        {
            try { if (Directory.Exists(firstJunction)) Directory.Delete(firstJunction); } catch { }
            try { if (Directory.Exists(reparseTarget)) Directory.Delete(reparseTarget, true); } catch { }
            try { if (Directory.Exists(reparseRoot)) Directory.Delete(reparseRoot, true); } catch { }
        }

        var nestedRoot = Path.Combine(Path.GetTempPath(), "jingsou-native-nested-reparse-" + Guid.NewGuid().ToString("N"));
        var nestedTarget = nestedRoot + "-target";
        Directory.CreateDirectory(Path.Combine(nestedRoot, "JingSou"));
        var nestedJunction = Path.Combine(nestedRoot, "JingSou", "NativeHost");
        try
        {
            CreateJunction(nestedJunction, nestedTarget);
            Check(RejectsReparseRoot(nestedRoot), "SELFTEST_TEMP_REPARSE_NESTED");
        }
        finally
        {
            try { if (Directory.Exists(nestedJunction)) Directory.Delete(nestedJunction); } catch { }
            try { if (Directory.Exists(nestedTarget)) Directory.Delete(nestedTarget, true); } catch { }
            try { if (Directory.Exists(nestedRoot)) Directory.Delete(nestedRoot, true); } catch { }
        }
    }

    private static int ChunkCount(int bytes) => (bytes + MaxChunkBytes - 1) / MaxChunkBytes;
    private static bool TtlValid(int ttl) => ttl is >= 30_000 and <= MaxTtlMs;

    private static bool IsKzHomeUrl(string? value)
    {
        if (!Uri.TryCreate(value, UriKind.Absolute, out var u)) return false;
        return u.Scheme == Uri.UriSchemeHttps && u.Host.Equals("yandex.kz", StringComparison.OrdinalIgnoreCase) &&
            u.IsDefaultPort && u.AbsolutePath == "/" && (u.Query.Length == 0 || u.Query == "?source=tabbar") && u.Fragment.Length == 0 &&
            string.IsNullOrEmpty(u.UserInfo);
    }

    private static string SafeFileName(string? value)
    {
        var name = Path.GetFileName(value ?? "jingsou-upload");
        name = Regex.Replace(name, "[^a-zA-Z0-9._-]", "_");
        return string.IsNullOrWhiteSpace(name) ? "jingsou-upload.png" : name[..Math.Min(name.Length, 80)];
    }

    private static bool HasExpectedImageSignature(string path, string mime)
    {
        Span<byte> head = stackalloc byte[16];
        using var stream = File.OpenRead(path);
        var count = stream.Read(head);
        var kind = mime.ToLowerInvariant();
        return kind switch
        {
            "image/png" => count >= 8 && head[..8].SequenceEqual(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }),
            "image/jpeg" => count >= 3 && head[0] == 0xff && head[1] == 0xd8 && head[2] == 0xff,
            "image/gif" => count >= 6 && (Encoding.ASCII.GetString(head[..6]) is "GIF87a" or "GIF89a"),
            "image/webp" => count >= 12 && Encoding.ASCII.GetString(head[..4]) == "RIFF" && Encoding.ASCII.GetString(head.Slice(8, 4)) == "WEBP",
            "image/avif" => count >= 12 && Encoding.ASCII.GetString(head.Slice(4, 4)) == "ftyp" &&
                (Encoding.ASCII.GetString(head.Slice(8, 4)) is "avif" or "avis"),
            _ => false
        };
    }

    private static string ExtensionFor(string mime) => mime.ToLowerInvariant() switch
    {
        "image/jpeg" => ".jpg", "image/webp" => ".webp", "image/gif" => ".gif",
        "image/avif" => ".avif", _ => ".png"
    };

    private static void DisposeSession(UploadSession s, bool deleteFiles)
    {
        try { s.Stream.Dispose(); } catch { }
        try { s.Hash.Dispose(); } catch { }
        if (!deleteFiles) return;
        foreach (var path in new[] { s.PartPath, s.FinalPath })
            try { if (File.Exists(path)) File.Delete(path); } catch { }
    }

    private static void CleanupExpiredSessions()
    {
        foreach (var s in Sessions.Values.Where(x => DateTimeOffset.UtcNow >= x.ExpiresAt).ToArray())
        {
            DisposeSession(s, true);
            Sessions.Remove(s.Id);
        }
    }

    private static string ResolveSafeTempRoot(string localAppData)
    {
        if (string.IsNullOrWhiteSpace(localAppData))
            throw new InvalidDataException("NATIVE_TEMP_ROOT_UNAVAILABLE");
        var current = Path.GetFullPath(localAppData);
        foreach (var segment in new[] { "JingSou", "NativeHost", "Temp" })
        {
            current = Path.Combine(current, segment);
            Directory.CreateDirectory(current);
            EnsureNotReparsePointDirectory(current);
        }
        return current;
    }

    private static void EnsureNotReparsePointDirectory(string path)
    {
        var info = new DirectoryInfo(path);
        info.Refresh();
        if (!info.Exists || (info.Attributes & FileAttributes.ReparsePoint) != 0)
            throw new InvalidDataException("NATIVE_TEMP_PATH_REPARSE_POINT");
        if (!Path.GetFullPath(info.FullName).Equals(Path.GetFullPath(path), StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("NATIVE_TEMP_PATH_INVALID");
    }

    private static void CleanupExpiredFiles(string root)
    {
        EnsureNotReparsePointDirectory(root);
        var ownedName = new Regex("^[a-f0-9]{32}\\\\.(part|png|jpg|webp|gif|avif)$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
        foreach (var file in Directory.EnumerateFiles(root))
        {
            try
            {
                if (!ownedName.IsMatch(Path.GetFileName(file))) continue;
                var attributes = File.GetAttributes(file);
                if ((attributes & (FileAttributes.ReparsePoint | FileAttributes.Directory)) != 0) continue;
                if (File.GetLastWriteTimeUtc(file) < DateTime.UtcNow.AddMilliseconds(-MaxTtlMs))
                    File.Delete(file);
            }
            catch { }
        }
    }

    private static string SafeCode(Exception ex)
    {
        var text = ex.Message.ToUpperInvariant();
        var match = Regex.Match(text, "NATIVE_[A-Z0-9_]+");
        return match.Success ? match.Value : "NATIVE_HOST_INTERNAL_ERROR";
    }

    private static byte[]? ReadExact(Stream input, int count)
    {
        var data = new byte[count];
        var offset = 0;
        while (offset < count)
        {
            var read = input.Read(data, offset, count - offset);
            if (read == 0) return offset == 0 ? null : throw new EndOfStreamException("NATIVE_MESSAGE_TRUNCATED");
            offset += read;
        }
        return data;
    }

    private static void WriteReply(Stream output, Reply reply)
    {
        var bytes = JsonSerializer.SerializeToUtf8Bytes(reply, JsonOptions);
        if (bytes.Length > MaxMessageBytes) throw new InvalidDataException("NATIVE_REPLY_TOO_LARGE");
        Span<byte> header = stackalloc byte[4];
        BinaryPrimitives.WriteInt32LittleEndian(header, bytes.Length);
        output.Write(header);
        output.Write(bytes);
        output.Flush();
    }
}

internal static class ChromeFileDialog
{
    internal sealed record SelectionResult(bool Ok, string Code);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentProcessId();

    [DllImport("kernel32.dll")]
    private static extern IntPtr OpenProcess(uint access, bool inherit, uint processId);

    [DllImport("kernel32.dll")]
    private static extern bool CloseHandle(IntPtr handle);

    [DllImport("kernel32.dll")]
    private static extern bool GetExitCodeProcess(IntPtr process, out uint exitCode);

    [DllImport("kernel32.dll")]
    private static extern bool EnumWindows(EnumWindowsProc callback, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);

    private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    internal sealed record DialogSnapshot(bool Ok, string Code, int[] Handles);

    internal static DialogSnapshot SnapshotCurrentDialogHandles()
    {
        var parentPid = ParentProcessId((uint)GetCurrentProcessId());
        if (parentPid == 0)
            return new DialogSnapshot(false, "NATIVE_CHROME_PARENT_NOT_FOUND", Array.Empty<int>());
        try
        {
            using var parent = Process.GetProcessById((int)parentPid);
            if (!parent.ProcessName.Equals("chrome", StringComparison.OrdinalIgnoreCase))
                return new DialogSnapshot(false, "NATIVE_PARENT_NOT_CHROME", Array.Empty<int>());
            var handles = FindChromeModalWindows((int)parentPid)
                .Select(window => window.Current.NativeWindowHandle)
                .Where(handle => handle != 0)
                .ToArray();
            return new DialogSnapshot(true, "NATIVE_DIALOG_SNAPSHOT_READY", handles);
        }
        catch
        {
            return new DialogSnapshot(false, "NATIVE_DIALOG_SNAPSHOT_FAILED", Array.Empty<int>());
        }
    }

    internal static SelectionResult SelectUnique(string filePath, TimeSpan timeout, int[] existingDialogHandles)
    {
        var parentPid = ParentProcessId((uint)GetCurrentProcessId());
        if (parentPid == 0) return new(false, "NATIVE_CHROME_PARENT_NOT_FOUND");
        using var parent = Process.GetProcessById((int)parentPid);
        if (!parent.ProcessName.Equals("chrome", StringComparison.OrdinalIgnoreCase))
            return new(false, "NATIVE_PARENT_NOT_CHROME");

        var deadline = DateTime.UtcNow + timeout;
        AutomationElement? dialog = null;
        while (DateTime.UtcNow < deadline)
        {
            var matches = FindChromeModalWindows((int)parentPid);
            if (matches.Count > 1) return new(false, "NATIVE_DIALOG_AMBIGUOUS");
            if (matches.Count == 1)
            {
                var candidate = matches[0];
                var handle = candidate.Current.NativeWindowHandle;
                var classification = ClassifyDialogCandidate(handle, candidate.Current.Name, existingDialogHandles);
                if (classification != "NATIVE_DIALOG_READY")
                    return new(false, classification);
                dialog = candidate;
                break;
            }
            Thread.Sleep(150);
        }
        if (dialog is null) return new(false, "NATIVE_DIALOG_NOT_FOUND");
        try
        {
            var edits = dialog.FindAll(TreeScope.Descendants,
                new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Edit));
            var opens = dialog.FindAll(TreeScope.Descendants,
                new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button));
            var visibleEdits = edits.Cast<AutomationElement>().Where(e =>
                e.Current.IsEnabled && !e.Current.IsOffscreen).ToArray();
            var namedFileEdits = visibleEdits.Where(e => e.Current.AutomationId == "1148").ToArray();
            var fileNameEdits = namedFileEdits.Length == 1 ? namedFileEdits :
                namedFileEdits.Length > 1 ? namedFileEdits : visibleEdits.Length == 1 ? visibleEdits : Array.Empty<AutomationElement>();
            var openButtons = opens.Cast<AutomationElement>().Where(e =>
                e.Current.IsEnabled && !e.Current.IsOffscreen &&
                Regex.IsMatch(e.Current.Name ?? "", "^(打开|Open|选择|Choose)$", RegexOptions.IgnoreCase)).ToArray();
            if (fileNameEdits.Length != 1 || openButtons.Length != 1)
                return new(false, "NATIVE_DIALOG_CONTROLS_AMBIGUOUS");
            if (!fileNameEdits[0].TryGetCurrentPattern(ValuePattern.Pattern, out var valueObject) ||
                !openButtons[0].TryGetCurrentPattern(InvokePattern.Pattern, out var invokeObject))
                return new(false, "NATIVE_DIALOG_PATTERN_UNAVAILABLE");
            var fileNamePattern = (ValuePattern)valueObject;
            fileNamePattern.SetValue(filePath);
            var actualValue = fileNamePattern.Current.Value;
            if (!string.Equals(actualValue, filePath, StringComparison.OrdinalIgnoreCase))
                return new(false, "NATIVE_DIALOG_VALUE_READBACK_MISMATCH");
            var currentDialogs = FindChromeModalWindows((int)parentPid);
            if (currentDialogs.Count != 1 || currentDialogs[0].Current.NativeWindowHandle != dialog.Current.NativeWindowHandle)
                return new(false, "NATIVE_DIALOG_IDENTITY_CHANGED");
            ((InvokePattern)invokeObject).Invoke();
            return new(true, "NATIVE_PICKER_SELECTION_ISSUED");
        }
        catch (ElementNotAvailableException) { return new(false, "NATIVE_DIALOG_DISAPPEARED"); }
        catch (InvalidOperationException) { return new(false, "NATIVE_DIALOG_ACTION_FAILED"); }
        catch (UnauthorizedAccessException) { return new(false, "NATIVE_UIA_ACCESS_DENIED"); }
    }

    internal static string ClassifyDialogCandidate(int handle, string? title, int[] existingDialogHandles)
    {
        if (handle == 0) return "NATIVE_DIALOG_HANDLE_INVALID";
        if (existingDialogHandles.Contains(handle)) return "NATIVE_DIALOG_PREEXISTING";
        return Regex.IsMatch(title ?? "", "^(打开|Open|选择文件|Choose File)$", RegexOptions.IgnoreCase)
            ? "NATIVE_DIALOG_READY" : "NATIVE_DIALOG_UNRECOGNIZED";
    }

    private static List<AutomationElement> FindChromeModalWindows(int chromePid)
    {
        var result = new List<AutomationElement>();
        var windows = AutomationElement.RootElement.FindAll(TreeScope.Children, Condition.TrueCondition);
        foreach (AutomationElement window in windows)
        {
            try
            {
                if (window.Current.ProcessId != chromePid || window.Current.ClassName != "#32770") continue;
                result.Add(window);
            }
            catch (ElementNotAvailableException) { }
        }
        return result;
    }

    private static uint ParentProcessId(uint pid)
    {
        const uint Snapshot = 0x00000002;
        var handle = CreateToolhelp32Snapshot(Snapshot, 0);
        if (handle == IntPtr.Zero || handle == new IntPtr(-1)) return 0;
        try
        {
            var entry = new PROCESSENTRY32 { dwSize = (uint)Marshal.SizeOf<PROCESSENTRY32>() };
            if (!Process32First(handle, ref entry)) return 0;
            do { if (entry.th32ProcessID == pid) return entry.th32ParentProcessID; }
            while (Process32Next(handle, ref entry));
            return 0;
        }
        finally { CloseHandle(handle); }
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct PROCESSENTRY32
    {
        public uint dwSize, cntUsage, th32ProcessID;
        public IntPtr th32DefaultHeapID;
        public uint th32ModuleID, cntThreads, th32ParentProcessID;
        public int pcPriClassBase;
        public uint dwFlags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szExeFile;
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint processId);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool Process32First(IntPtr snapshot, ref PROCESSENTRY32 entry);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool Process32Next(IntPtr snapshot, ref PROCESSENTRY32 entry);
}
