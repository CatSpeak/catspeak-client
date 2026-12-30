# Test the 3D lobby on one computer

## Normal meeting flow with two local accounts

With the local Docker stack, LiveKit and `npm run dev` running, open [CatSpeak](http://localhost:5173/zh) in two separate browser profiles. Use the seed password from section 4 of `../catspeak-setup/README.md` only with the local API.

1. Sign in as `student@catspeak.local` in Chrome. Open the saved **Local LiveKit Test** room or create a room and join it.
2. Sign in as `teacher@catspeak.local` in Edge or a private window. Open the same meeting link and join. Use headphones or mute both microphones to avoid feedback.
3. Choose **3D** and enter the same scene in both windows. Room IDs belong to the local database. If an old link stops working, copy the current link from the host.

## Check the connection

Both browsers should log the same session and room IDs after joining. If they differ, refresh both windows and rejoin from the same meeting link.

Move with WASD and click to raise your hands. Check the other browser for movement. Press Esc to release the mouse. Try sitting with F and switching scenes together. Choose **Video** to return to the call.
