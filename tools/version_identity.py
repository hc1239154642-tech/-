"""Keep the user-facing V4 version tied to the Chrome manifest version."""
def validate_display_version(manifest):
    version = manifest['version']
    if int(version.split('.')[0]) >= 4 and 'version_name' in manifest:
        raise ValueError('V4+ manifest must omit version_name; Chrome must display the actual version: ' + version)
