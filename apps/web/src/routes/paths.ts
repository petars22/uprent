const plannerRoot = "/planer";

const previewSegment = "pregled";

export const plannerSegments = {
  runPattern: ":id",
  previewPattern: `${previewSegment}/:id`,
};

export const paths = {
  overview: "/podaci",
  planner: plannerRoot,
  history: "/povijest",
  analytics: "/analitika",
  signIn: "/prijava",
  register: "/registracija",
  run: (id: string) => `${plannerRoot}/${encodeURIComponent(id)}`,
  preview: (id: string) =>
    `${plannerRoot}/${previewSegment}/${encodeURIComponent(id)}`,
};
