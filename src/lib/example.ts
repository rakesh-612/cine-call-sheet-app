import type { Sheet } from "./types";

/** Sample data for "Try an example". Fictional production and people. */
export const exampleSheet = (): Sheet => ({
  day: {
    title: "Golden Hour",
    date: nextSaturday(),
    location: "Harbour Street Studios, Stage 2",
    callTime: "06:30",
  },
  scenes: [
    {
      id: crypto.randomUUID(),
      number: "1",
      description: "EXT. Rooftop, Maya watches the sunrise",
      time: "07:30",
    },
    {
      id: crypto.randomUUID(),
      number: "4",
      description: "INT. Kitchen, Maya finds the letter",
      time: "10:00",
    },
    {
      id: crypto.randomUUID(),
      number: "7",
      description: "INT. Kitchen, Sam confronts Maya",
      time: "13:30",
    },
  ],
  cast: [
    {
      id: crypto.randomUUID(),
      name: "Priya Nair",
      character: "Maya",
      callTime: "06:45",
    },
    {
      id: crypto.randomUUID(),
      name: "Daniel Okafor",
      character: "Sam",
      callTime: "11:30",
    },
    {
      id: crypto.randomUUID(),
      name: "Lena Ruiz",
      character: "Mrs. Hart",
      callTime: "12:00",
    },
  ],
});

export const examplePaste = `Sc 9  EXT. Harbour wall, Sam waits in the rain  15:00
Sc 12  INT. Bus, Maya reads the letter again  16:30
14 - EXT. Pier at dusk, they meet - 6:15 pm`;

function nextSaturday(): string {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
