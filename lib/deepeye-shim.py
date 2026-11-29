#!/usr/bin/env python3
"""Run the upstream Deep Eye tool (tools/deep-eye) from inside Moundshroud.

This shim exists for one reason: a module of the upstream tool can be unreadable
on a Windows machine, because the local security software quarantines files that
look like exploit tooling. Only that one import then breaks, and the whole
program refuses to start. The shim checks whether each such file can actually be
read, and if one cannot, it registers a harmless stand-in in its place so the
rest of the scan still runs. It never edits the upstream source.

Usage:
    python lib/deepeye-shim.py <deep-eye-root> [deep_eye.py args...]
"""
import os
import runpy
import sys
import types

# module path -> (class name, method names the engine calls on it)
OPTIONAL = {
    'modules.file_upload.upload_tester': 'FileUploadTester',
}


def blocked(module_path, root):
    relative = module_path.replace('.', os.sep) + '.py'
    file = os.path.join(root, relative)
    if not os.path.isfile(file):
        return True
    try:
        with open(file, 'rb') as handle:
            handle.read(1)
        return False
    except OSError:
        return True


def stub(module_path, class_name):
    module = types.ModuleType(module_path)

    class StandIn:
        def __init__(self, *args, **kwargs):
            pass

        def __getattr__(self, name):
            def empty(*args, **kwargs):
                return []
            return empty

    StandIn.__name__ = class_name
    module.__dict__[class_name] = StandIn
    sys.modules[module_path] = module


def main():
    if len(sys.argv) < 2:
        print('usage: deepeye-shim.py <deep-eye-root> [args...]')
        return 2
    root = os.path.abspath(sys.argv[1])
    entry = os.path.join(root, 'deep_eye.py')
    if not os.path.isfile(entry):
        print('deep-eye was not found at ' + root)
        return 2
    os.chdir(root)
    sys.path.insert(0, root)
    sys.argv = [entry] + sys.argv[2:]
    for module_path, class_name in OPTIONAL.items():
        if blocked(module_path, root):
            stub(module_path, class_name)
            print('[deepeye] ' + module_path + ' is unreadable on this PC (security software); '
                  'running without that one check.', flush=True)
    runpy.run_path(entry, run_name='__main__')
    return 0


if __name__ == '__main__':
    sys.exit(main())
