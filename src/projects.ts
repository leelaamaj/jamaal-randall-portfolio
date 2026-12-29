type Project = {
  id: 'jazzman' | 'ora' | 'isla' | 'snackcheck'
  name: string
  image: string
  label: string
  summary: string
  tech: string
  architecture: string
  proof: string
  notes: [string, string, string, string]
}

export const projects = [
  {
    id: 'jazzman', name: 'JAZZMAN', image: 'jazzman-single', label: 'Music visualization and art direction',
    summary: 'I recorded this single as Lee Wolfé. Then I turned the sound into a record you can read.',
    tech: 'Fuser · GPT Image · Seedance · SVG',
    architecture: 'I built a 20-node campaign workflow in Fuser. For this site I turned measurements from my recording into two contours and a ring of marks on a record.',
    proof: 'Inspect any of 193 samples and compare the same frame before and after the reveal.',
    notes: [
      'I wrote and recorded the song as Lee Wolfé. I came up with the eyeless audience, directed the images and chose the order of the reveal.',
      'I wanted the audience to notice the woman first. Keeping the light and framing consistent lets the missing eyes register a beat later.',
      'I used GPT Image for the stills and Seedance for a five-second silent vertical teaser. A three-frame storyboard here shows the sequence without loading a video.',
      'I would run two openings, one starting with the crowd and one with the woman, and compare saves per 1,000 views. That test is still a proposal.'
    ]
  },
  {
    id: 'ora', name: 'O.R.A.', image: 'notes', label: 'Collaborative AI whiteboard',
    summary: 'Two assistants, one whiteboard. Who gets to see the first answer?',
    tech: 'React Flow · TypeScript · FastAPI · PostgreSQL',
    architecture: 'The shared canvas holds notes and assistant turns. A contributor can ask for an independent answer or approve a handoff to a second assistant.',
    proof: 'Try both decisions in a local replay, then watch the original prototype recording.',
    notes: [
      'I built O.R.A. to let collaborators bring their own AI assistants to a shared whiteboard. The first problem I wanted to try was a disagreement about a chorus.',
      'I made the handoff visible. An editor can inspect the exact text a second assistant would receive and decide whether to share it.',
      'React Flow and TypeScript handle the canvas. FastAPI and PostgreSQL support the board and its stored state. Per-turn approval adds a click but keeps independent answers possible.',
      'This site replays one scripted exchange locally. The screen recording below shows the actual whiteboard in its simulated AI mode.'
    ]
  },
  {
    id: 'isla', name: 'Isla', image: 'cat', label: 'Native 3D desktop companion',
    summary: 'I wanted my Mac to have the same little interruption as my desk.',
    tech: 'Swift · AppKit · Metal',
    architecture: 'Swift keeps track of behavior and the jointed mesh. Metal draws the character. A separate AppKit layer handles the optional pointer interaction.',
    proof: 'Turn the model through nine captured views, then compare two play poses.',
    notes: [
      'I modeled a desktop companion after my gray tabby. I built a jointed mesh and placed her coat markings so she would still look like Isla when she turned around.',
      'A cat should pick her moment. In the native prototype, pointer play can wait for the cursor to go quiet before she takes an interest.',
      'I separated her behavior from macOS cursor control. That lets me test movement with a simulated pointer while the real one stays put.',
      'These frames come from the native 3.3.1 render study. The viewer switches between captures. The actual companion runs in Swift, AppKit and Metal on macOS.'
    ]
  },
  {
    id: 'snackcheck', name: 'SnackCheck', image: 'fruit', label: 'AI workflow automation',
    summary: 'What should an AI explain when the product label is incomplete?',
    tech: 'n8n · JavaScript · Open Food Facts · Groq',
    architecture: 'An n8n workflow looks up a barcode, checks for missing fields and runs JavaScript rules before Groq explains a valid result.',
    proof: 'Walk through four cases from a project with 20 logic checks and six test fixtures.',
    notes: [
      'I built a barcode workflow for an AI engineering assignment. I wanted to see exactly where a rating came from, even if a language model was unavailable.',
      'The rules count how many thresholds a product crosses, then keep the stricter of that result and the Nutri-Score band. Try Coca-Cola to see why both inputs matter.',
      'Groq only explains the result. If the lookup lacks a required value, the workflow stops before asking for an explanation. A missing number can’t quietly become a zero.',
      'I used 20 logic checks and six test fixtures to cover issues including missing inputs and API failures. Four examples are available here, including a synthetic failure.'
    ]
  }
] as const satisfies readonly Project[]
export const titles = {
  home: 'Jamaal Randall | AI Creative Technologist',
  engineering: 'Engineering | Jamaal Randall',
  build: 'How I built this site | Jamaal Randall',
  ...Object.fromEntries(projects.map(p => [p.id, p.name + ' | ' + p.label + ' by Jamaal Randall']))
}
export const contacts = {
  email: 'leealday@gmail.com',
  linkedin: 'https://www.linkedin.com/in/jamaal-randall-57142494/',
  github: 'https://github.com/leelaamaj',
  resume: '/Jamaal_Randall_AI_Creative_Technologist.pdf'
} as const
