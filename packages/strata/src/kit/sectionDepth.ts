/**
 * How many `Section`s (or titled `Surface`s) sit between a heading and its
 * frame. Its own module so `HeadingLevel` (which starts a fresh count) and
 * `Section` (which adds to it) share it without importing each other.
 */
import { createContext } from 'react';

export const SectionDepth = createContext(0);
