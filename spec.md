# Fix profile-save e2e flake

Root cause: "a new visitor's record is stored only once they save a username" waited on `toHaveValue(name)`, which passes right after `fill()` (the typed value), before the save POST completes. The store read then raced the server write.

Fix: wait for the end state the player sees after the save, the Save button disappearing (the saved profile renders a read-only name), before reading the store. The app is fine: the handler awaits `setName` before the 303.
