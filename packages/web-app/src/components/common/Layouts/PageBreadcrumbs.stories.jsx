import AppLink from '@/components/common/AppLink';
import PageBreadcrumbs from './PageBreadcrumbs';

const meta = {
  title: 'Layouts/PageBreadcrumbs',
  component: PageBreadcrumbs
};

export default meta;

export const Region = {
  render: () => (
    <PageBreadcrumbs>
      <AppLink to="/ui/countries" underline="hover" color="inherit">
        Countries
      </AppLink>
      <AppLink to="/ui/countries/FR" underline="hover" color="inherit">
        France
      </AppLink>
    </PageBreadcrumbs>
  )
};
