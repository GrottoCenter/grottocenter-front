import EntityId, { EntityNameWithId } from './EntityId';

export default {
  title: 'Common/EntityId',
  component: EntityId,
  args: { id: 235631 }
};

export const Compact = {};
export const WithName = {
  render: ({ id }) => <EntityNameWithId name="Grotte Papy" id={id} />
};
export const BelowTitle = {
  render: ({ id }) => (
    <div>
      Grotte Papy
      <EntityId id={id} stacked />
    </div>
  )
};
export const PageHeading = { args: { variant: 'body2' } };
