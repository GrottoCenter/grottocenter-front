import { usePageTitle } from '@/hooks/usePageTitle';
import LatestBlogNewsSection from './LatestBlogNewsSection';

const NewsPage = () => {
  usePageTitle({ messageId: 'News' });
  return <LatestBlogNewsSection />;
};

export default NewsPage;
