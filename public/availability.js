export function availability(item, now = Date.now()) {
  const { opensAt, deadlineAt, verifyBy, applicationState } = item;
  if (verifyBy && now >= Date.parse(verifyBy)) return "unknown";
  if (deadlineAt && now >= Date.parse(deadlineAt)) return "closed";
  if (opensAt && now < Date.parse(opensAt)) return "upcoming";
  if (applicationState) return applicationState;
  return "unknown";
}
export function availabilityLabel(item, now = Date.now()) {
  const state = availability(item, now);
  if (state === "closed") return item.expiredStatus ?? "Deadline passed";
  if (state === "open" && item.deadlineLabel) return "Apply by " + item.deadlineLabel;
  return item.status;
}
