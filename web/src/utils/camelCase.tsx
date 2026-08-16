export const toPascalCase = (str: string) => {
  return str
    .split(/[\s_-]+/) // Split by spaces, underscores, and hyphens
    .filter(word => word.length > 0) // Remove empty strings
    .map((word) => {
      // PascalCase: uppercase first char and lowercase the rest for all words
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join('');
}