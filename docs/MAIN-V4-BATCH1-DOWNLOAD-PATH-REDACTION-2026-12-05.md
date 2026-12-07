# Download ledger path redaction compatibility follow-up

The redaction fence now catches both Windows path separators (`C:\\Users\\...` and `C:/Users/...`), in addition to UNC and common POSIX paths. Added the forward-slash Windows form to the same adversarial regression. This is a narrow compatibility completion of the no-disk-path persistence contract; no download or file-open behavior changed.
