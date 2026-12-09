"""Explicit, isolated host test configuration. Never change browser policy."""
import argparse
from pathlib import Path


def browser_options(parser):
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--browser', type=Path, help='Explicit local executable (Brave/Chromium)')
    mode.add_argument('--bundled', action='store_true', help='Playwright Chromium installed by the user')
    parser.add_argument('--headed', action='store_true', help='Show the isolated test browser')
    return parser


def launch_options(args):
    options = {'headless': not args.headed}
    if args.browser:
        executable = args.browser.expanduser().resolve(strict=True)
        if not executable.is_file():
            raise ValueError('Browser executable is not a file')
        options['executable_path'] = str(executable)
    elif args.bundled:
        options['channel'] = 'chromium'
    elif Path('/usr/bin/chromium').is_file():
        options['executable_path'] = '/usr/bin/chromium'
    else:
        raise ValueError('Select --browser or --bundled; no implicit browser install')
    return options
