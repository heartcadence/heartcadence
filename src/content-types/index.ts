// The list of content types. One line per type, in this file only.
// To add a type: create src/content-types/<name>.ts that exports a collection called <name>, then add:
//   export { <name> } from './<name>';
// To remove it, delete that line. Features never edit each other's schema.
export { blog } from './blog';
export { landing } from './landing';
