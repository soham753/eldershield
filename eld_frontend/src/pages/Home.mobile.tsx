import { HomeDesktop, type HomePageProps } from './Home.desktop';

export function HomeMobile(props: HomePageProps) {
  return <HomeDesktop {...props} />;
}
