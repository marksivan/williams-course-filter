export const TIME_PICKER_STEP_MINUTES = 5;

export function timePickerOptions(selectedMinutes: number, step = TIME_PICKER_STEP_MINUTES): number[] {
  const options: number[] = [];
  for (let minutes = 0; minutes < 24 * 60; minutes += step) {
    options.push(minutes);
  }
  if (
    Number.isInteger(selectedMinutes) &&
    selectedMinutes >= 0 &&
    selectedMinutes < 24 * 60 &&
    !options.includes(selectedMinutes)
  ) {
    options.push(selectedMinutes);
    options.sort((left, right) => left - right);
  }
  return options;
}
