import PointDocumentBadge from './PointDocumentBadge';

export default {
  title: 'Maps/Point document badge',
  component: PointDocumentBadge,
  args: { count: 2 }
};

export const Default = {};
export const MultipleDigits = { args: { count: 123 } };
