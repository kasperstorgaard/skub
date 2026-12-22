# The editor autosave test waits for hydration

The name is editable in the server-rendered HTML, but only the hydrated island saves it. On slow WebKit mobile runs the test edited before hydration, so no save fired and `waitForResponse` timed out. The test now waits for the editor island to hydrate before editing.
