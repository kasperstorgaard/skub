# Logout ends every session it is shown

Logout deleted both of a request's sessions (the signed `session` cookie's and the legacy `auth_session`) in the resolved player's object. When the two cookies belong to different players, the other's session survived. Now each is deleted where it lives: the cookie session in its own player's object, the legacy one in its owner's, found through the legacy-session index. Logout kills every session it was presented with.

Also fixes the parity row to name the web test (`logout_test.ts`).
