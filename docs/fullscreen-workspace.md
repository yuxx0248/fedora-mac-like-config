# Fullscreen workspace isolation (GNOME 51)

This first-party GNOME Shell extension moves an ordinary window that becomes
fullscreen to a newly created workspace immediately to the right of its current
workspace when that workspace contains other ordinary windows. The other windows
stay where they are. If the source workspace is active, focus follows the
fullscreen window; a background fullscreen event does not change the active
workspace. If the fullscreen window is alone, the extension creates no workspace.

Ordinary new windows must not share a workspace with a non-minimized normal
fullscreen window. The newcomer moves to a newly created workspace immediately
to the right of the fullscreen-hosting workspace, including when a launcher
assigned it elsewhere after creation. Focus follows only when the source workspace
or the recorded creation-origin workspace was active. Workspace numbering may
change as workspaces are inserted and GNOME removes empty workspaces.

Fullscreen windows are rechecked when they move between workspaces and when they
are restored from minimization. A minimized fullscreen window reserves no
workspace. Exiting fullscreen does not move anything back. Dialogs, transient and
sticky windows are exempt. Ulauncher, Handy windows and the `wl-clipboard` helper
used when Handy pastes transcription are also exempt. Applications launched from
Ulauncher are still subject to the new-window rule. A link or launcher that only
activates an existing application window does not create a new window and is not
moved by the new-window rule.

GNOME 51 on Wayland is the only targeted version. With primary-only workspaces,
windows on secondary monitors can be visible across workspaces; test multi-monitor
setups separately. Other extensions that move windows or fullscreen them later can
change the result (including the locally installed ZCode Auto Place extension). This
integration uses Shell internals and is installed by the default installer on GNOME Shell 51 and is separate from GSettings profiles.

## Automatic cleanup of empty workspaces

Dynamic workspaces are part of the default profile. To apply only this setting, use the dedicated profile:

```bash
./install.sh --profile dynamic-workspaces --dry-run
./install.sh --profile dynamic-workspaces
```

This profile only manages `org.gnome.mutter dynamic-workspaces=true`; it does not
change shortcuts, install the extension, or change other settings. The installer
preserves an explicit existing `false` value unless `--force` is supplied. GNOME
removes empty workspaces automatically and generally keeps one empty workspace;
workspace numbers may change. Applications or extensions that depend on a fixed
workspace number, such as ZCode Auto Place, may therefore behave differently.
The overview does not gain a manual delete button. Check the effective value with
`gsettings get org.gnome.mutter dynamic-workspaces`. To restore a value changed
by the installer, use `python3 src/fedora_mac_like/cli.py rollback` and select the
appropriate backup if needed. Manually setting the value is not captured in an
installer backup.

## Fullscreen extension

Install for the current user from the repository root:

```bash
mkdir -p /tmp/fml-fullscreen-workspace-package
gnome-extensions pack integrations/fullscreen-workspace/fullscreen-workspace@fedora-mac-like-config --out-dir /tmp/fml-fullscreen-workspace-package
gnome-extensions install /tmp/fml-fullscreen-workspace-package/fullscreen-workspace@fedora-mac-like-config.shell-extension.zip
gnome-extensions enable fullscreen-workspace@fedora-mac-like-config
```

GNOME Shell may need a manual logout and login to discover a new extension on
Wayland. No session is restarted automatically. If a package or extension with this
UUID already exists, inspect it before replacing it. To undo:

```bash
gnome-extensions disable fullscreen-workspace@fedora-mac-like-config
gnome-extensions uninstall fullscreen-workspace@fedora-mac-like-config
```

Interactive checks: open a new browser window from a fullscreen application; verify it lands immediately to the right of the fullscreen workspace and focus follows only when the source or recorded creation-origin workspace was active. Fullscreen a window with other ordinary windows on its workspace; verify the fullscreen window moves right, its companions stay, and a background event does not steal focus. Check workspace order, minimized restoration, and exit-fullscreen behavior. Test Handy dictation again. Also test app dialogs, a link opening an existing browser window, multiple
monitors, fixed and dynamic workspaces, and other window placement extensions. Check
`gnome-extensions info fullscreen-workspace@fedora-mac-like-config` and
`journalctl --user -b /usr/bin/gnome-shell` if it does not load. These behaviors have
not been verified interactively on real Fedora hardware.
