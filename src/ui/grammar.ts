/** The engine writes "Ada draws a card". When a player is simply called "You", this makes it read naturally. */
export function speak(text: string, names: [string, string]): string {
  if (!names.includes('You')) return text;
  const foe = names[0] === 'You' ? names[1] : names[0];
  return text.split(foe).map((part) => part
    .replace(/(^|: |\. )You (\w+)s\b/g, (_, a: string, verb: string) => `${a}You ${verb === 'ha' ? 'have' : verb === 'i' ? 'are' : verb}`)
    .replace(/(^|: |\. )(You \w+.*) and (get|lose)s /g, '$1$2 and $3 ')
    .replace('You end the turn', 'You end your turn')
    .replace(/(^|: |\. )You's\b/g, '$1Your')
    .replace(/\bYou's\b/g, 'your')
    .replace(/([a-z,)]) You\b/g, '$1 you')).join(foe);
}
