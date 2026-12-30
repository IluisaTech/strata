/**
 * `inert` as a JSX prop on the React the tests run on: a boolean on React 19
 * (which drops `inert=""` without writing it), the empty string on React 18
 * (which drops `true`). Typed loosely so the same spread checks against both
 * `@types/react` majors.
 */
import { version } from 'react';

export const inertProps: {} = Number(version.split('.')[0]) >= 19 ? { inert: true } : { inert: '' };
