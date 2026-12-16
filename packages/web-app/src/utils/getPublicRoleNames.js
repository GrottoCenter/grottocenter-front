export const getPublicRoleNames = groups => [
  ...new Set(
    (groups ?? [])
      .map(group => group.name)
      .filter(name => name && name !== 'User')
  )
];
