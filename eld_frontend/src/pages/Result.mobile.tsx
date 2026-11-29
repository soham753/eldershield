import { ResultDesktop, type ResultPageProps } from './Result.desktop';

export function ResultMobile(props: ResultPageProps) {
  return <ResultDesktop {...props} />;
}
