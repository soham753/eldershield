import { LearnDesktop, type LearnPageProps } from './Learn.desktop';

export function LearnMobile(props: LearnPageProps) {
  return <LearnDesktop {...props} />;
}
