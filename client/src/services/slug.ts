/** "Mohana priya" and "Mohana_Priya" both become "mohana-priya". */
export const slug = (name: string) =>
  name.normalize('NFC').toLocaleLowerCase('en').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
