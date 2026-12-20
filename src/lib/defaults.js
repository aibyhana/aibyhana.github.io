// What the site falls back on when a content file leaves something out.
export const WORDS = {
  authorName: "",
  research: "Research", programs: "Programs", now: "Now", blog: "Blog", cv: "CV", hello: "Contact me",
  researchTitle: "Research", programsTitle: "Courses and programs", blogTitle: "Blog", cvTitle: "CV",
  rightNow: "Right now", updated: "Updated {month}.", fig: "Fig.", project: "Project:",
  latest: "Latest", kindBlog: "Blog", kindResearch: "Research", backTo: "Back to {kind}", prevPost: "Previous:", nextPost: "Next:", attn: "attention", abstract: "Abstract",
  back: "Back to all posts", older: "Older:", newer: "Newer:", halfWritten: "Half written", nothingYet: "Nothing here yet.",
  experience: "Experience", education: "Education", cvResearch: "Research", service: "Service", training: "Training", skills: "Skills", languages: "Languages",
  all: "See all", contents: "Contents", minutes: "{n} min read", copy: "Copy", copied: "Copied", brand: "", smaller: "Smaller text", larger: "Larger text",
  contact: "Contact", contactName: "Your name", contactEmail: "Your email", contactText: "Your message", contactSend: "Send", contactSending: "Sending.", contactSent: "Sent. Thank you.",
  contactMail: "Your mail app has opened with the message. Send it from there.", contactFail: "That did not go through. Please try again in a while.", contactNeed: "Please fill in your name, your email and a message.",
  contactDemo: "This is the preview. Nothing was sent.", contactSubject: "A message from {name}",
  about: "About", aboutTitle: "About me", contactTitle: "Contact me", bookmarks: "Bookmarks", bookmarksTitle: "Bookmarks", allKinds: "All", videoKind: "Video", play: "Play here",
  brain: "Second brain", garden: "Garden", flipDark: "Dark mode", flipLight: "Light mode", write: "Settings", skip: "Skip to the page", copyright: "© {year} {name}.", lastUpdated: "Last modified: {date}", portrait: "A pixel portrait of {name}", photo: "A photo of {name}"
};
export const CLOCK = { place: "", zone: "UTC", line: "It's {time} in {place}.", asleep: "", run: "", weekend: "", work: "", evening: "", morning: "" };
// theme: "nineties" (90s HTML: Gelasio, plain links, pixel pictures), "enterprise" (Enterprise AI: a lab's journal in Newsreader, pixel figures, a terminal for searching)
// "mono" (Mono: Geist Mono alone, black and white, links that invert) "modern" (Modern HTML: the layout of 90s HTML in Geist, a pale column, the pixel icons kept small)
// "margins" (Margins: a calm academic page in Source Serif, notes in the margin, for researchers)
// or "docs" (Docs: a documentation site built on the 90s HTML pages, in Geist, with a contents list beside each note)
export const LOOK = { theme: "nineties", paper: "#fdfcf8", font: "karla", flipped: false, nav: true, side: "none", feed: "tiles", pop: "#ffe45c", robot: false, plants: false, inkPicker: true };
export const PAGES = ["research", "programs", "blog", "cv"];          // the parts of the home page that have a page of their own
export const HOME = [["research", "left"], ["programs", "left"], ["now", "right"], ["blog", "right"], ["cv", "right"], ["hello", "right"]].map(p => ({ key: p[0], col: p[1], show: true }));
// the fonts to choose from. Each sets the face and the overall size that suits it.
export const FONTS = {
  karla: { name: "Karla", css: "Karla:ital,wght@0,400;0,600;0,800;1,400", stack: '"Karla","Helvetica Neue",Helvetica,Arial,sans-serif', size: ".96" },
  plex: { name: "IBM Plex Sans", css: "IBM+Plex+Sans:ital,wght@0,400;0,600;0,700;1,400;1,600", stack: '"IBM Plex Sans","Helvetica Neue",Helvetica,Arial,sans-serif', size: ".89" },
  mono: { name: "IBM Plex Mono", css: "IBM+Plex+Mono:ital,wght@0,400;0,600;0,700;1,400", stack: '"IBM Plex Mono",ui-monospace,Menlo,Consolas,"Liberation Mono",monospace', size: ".84" },
  lora: { name: "Lora, like a paper", css: "Lora:ital,wght@0,400;0,600;0,700;1,400;1,600", stack: '"Lora",Georgia,"Times New Roman",serif', size: ".97" },
  dmsans: { name: "DM Sans with Crimson headings", css: "DM+Sans:ital,wght@0,400;0,500;0,700;1,400&family=Crimson+Text:ital,wght@0,600;0,700;1,600", stack: '"DM Sans","Helvetica Neue",Helvetica,Arial,sans-serif', size: ".94" },
  cardo: { name: "Cardo", css: "Cardo:ital,wght@0,400;0,700;1,400", stack: '"Cardo",Georgia,"Times New Roman",serif', size: "1" },
  plain: { name: "Helvetica or Arial", css: "", stack: '"Helvetica Neue",Helvetica,Arial,sans-serif', size: ".89" },
  times: { name: "Times, like a web page from the 90s", css: "", stack: '"Times New Roman",Times,"Liberation Serif",serif', size: "1", scale: "1.08" },
  // Nunito is kept on the site itself (public/fonts, with its licence), so nothing is fetched from elsewhere for it
  nunito: { name: "Nunito, soft and rounded", css: "", stack: '"Nunito","Trebuchet MS",Verdana,sans-serif', size: "1", scale: "1.03" },
  // Literata, made for reading long texts on screens; kept on the site itself too
  // Verdana, the font of the web in the 90s, made to be read on a screen; on a computer without it, Tahoma or DejaVu Sans
  verdana: { name: "Verdana, like the web in the 90s", css: "", stack: 'Verdana,Geneva,Tahoma,"DejaVu Sans",sans-serif', size: "0.94", scale: "1" },
  gelasio: { name: "Gelasio, Georgia's twin, made for screens", css: "", stack: '"Gelasio",Georgia,"Times New Roman",serif', size: "1", scale: "0.95" },
  times: { name: "Times, as a plain HTML page shows it", css: "", stack: '"Times New Roman",Times,"Liberation Serif","Nimbus Roman",serif', size: "1", scale: "1" },
  literata: { name: "Literata, a serif made for reading on screens", css: "", stack: '"Literata","Iowan Old Style",Georgia,serif', size: "1", scale: "1.02" }
};
