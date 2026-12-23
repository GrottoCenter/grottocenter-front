import { fn } from 'storybook/test';
import DocumentUnlink from './DocumentUnlink';

export default {
  title: 'Common/DocumentsList/DocumentUnlink',
  component: DocumentUnlink,
  args: {
    document: { id: 1, title: 'Survey' },
    onUnlink: fn()
  }
};

export const Standalone = {};
export const Grouped = { args: { grouped: true } };
