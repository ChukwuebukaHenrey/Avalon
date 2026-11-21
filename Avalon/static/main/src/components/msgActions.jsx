// SectionMessage `actions` must be React elements (SectionMessageAction), not
// plain objects: an object array throws while rendering and blanks the app.
import React from 'react';
import { SectionMessageAction } from '@atlaskit/section-message';

/** [{ key, text, onClick }] -> SectionMessageAction elements. */
export default function msgActions(list) {
  return list.map(({ key, text, onClick }) => (
    <SectionMessageAction key={key} onClick={onClick}>
      {text}
    </SectionMessageAction>
  ));
}
