# Keith demo — narration script

Screen recording: `recordings/keith-demo-under-60.webm`

| | |
|---|---|
| Duration | **48.7 seconds** |
| Picture | 1280×720, 25 fps, VP9, no audio |
| Size | about 6.0 MB |
| Sign-in on screen | Demo Lead (`demo@codealpha.dev`), password filled by the picker |

The first second is a blank frame while the page loads. Start speaking at 0:03. Read each line at its timestamp and finish before the next one. The picture already shows the clicks.

The card that opens and moves is **Design the board layout**. Undo puts it back in In progress, so the demo data ends where it started.

## Voiceover

**0:03**  
Keith keeps the team's projects, boards, and people in one place. Choose Demo Lead. The email and password fill in.

**0:07**  
Good evening, Demo. Five overdue, twenty tasks, eight in progress. Website launch is next.

**0:13**  
Projects lists the boards. Open Website launch.

**0:16**  
To do, In progress, and Done. Priority, due date, and people sit on every card.

**0:19**  
Design the board layout. Description, checklist, and a comment from Avery.

**0:23**  
Drag it toward Done. Keith names the move and offers Undo.

**0:27**  
Undo puts the card back in progress. List is the same work as a table.

**0:31**  
Activity is the trail of moves and comments.

**0:34**  
Team is Demo Lead, Avery Cole, and Mina Shah, with the open work still on each plate.

**0:37**  
The roadmap sets every dated card on the day it's due.

**0:42**  
Settings is the account for demo@codealpha.dev. The theme turns the workspace dark, and back to light.

**0:46**  
And you're back on today's work.

## Recording the voice

The file is a silent WebM. Chrome and VLC play it. Playwright's ffmpeg can encode VP9 only, so this take was not converted to MP4.

Drop the webm on a timeline in DaVinci Resolve, CapCut, or Clipchamp and record the voiceover against the timestamps above. If a tool refuses the file, install a full ffmpeg and run:

```text
ffmpeg -y -i keith-demo-under-60.webm -an -c:v libx264 -pix_fmt yuv420p -movflags +faststart keith-demo-under-60.mp4
```
