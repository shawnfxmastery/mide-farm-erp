export function existingProjectName(names: string[], input: string): string {
  const trimmed = input.trim();
  return names.find((name) => name.trim().toLocaleLowerCase() === trimmed.toLocaleLowerCase())?.trim() ?? trimmed;
}
