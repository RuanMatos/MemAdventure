const paths = {
  qi: <><path d="M12 2 19 9 12 22 5 9Z"/><path d="M5 9h14M9 9l3 13 3-13M9 9l3-7 3 7"/></>,
  wood: <><path d="m5 8 11-5 4 4-11 6Z"/><path d="M5 8c-3 1-3 6 0 7s6-4 4-6c-1-2-3-2-4-1Z"/><path d="m9 13 11-6v6L9 19M4 12l2 1"/></>,
  stone: <><path d="m3 15 4-8 8-3 6 8-3 7-11 1Z"/><path d="m7 7 5 6 9-1M12 13l-5 7"/></>,
  herb: <><path d="M5 21c5-8 8-11 15-17M8 16C2 15 3 8 3 8s7 0 7 6M12 12C10 5 17 3 21 3c0 6-3 10-9 9"/></>,
  food: <><path d="M3 12h18c-1 5-4 8-9 8s-8-3-9-8ZM7 22h10M7 9c-2-2 2-3 0-6m5 6c-2-2 2-3 0-6m5 6c-2-2 2-3 0-6"/></>,
  people: <><circle cx="10" cy="7" r="3"/><path d="M3 20v-2c0-4 3-6 7-6s7 2 7 6v2ZM16 4c5 0 6 6 2 8m1 2c3 1 4 3 4 6"/></>
};
export function ResourceIcon({ name }: { name: keyof typeof paths }) {
  return <svg className="resource-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
