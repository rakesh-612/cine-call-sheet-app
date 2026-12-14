/** Times are stored as 24-hour "HH:MM" strings, the format <input type="time"> uses. */
export type Time = string;

export interface ShootDay {
  title: string;
  date: string; // "YYYY-MM-DD"
  location: string;
  callTime: Time;
}

export interface Scene {
  id: string;
  number: string;
  description: string;
  time: Time;
}

export interface CastMember {
  id: string;
  name: string;
  character: string;
  callTime: Time;
}

export interface Sheet {
  day: ShootDay;
  scenes: Scene[];
  cast: CastMember[];
}

export const emptySheet = (): Sheet => ({
  day: { title: "", date: "", location: "", callTime: "" },
  scenes: [],
  cast: [],
});
