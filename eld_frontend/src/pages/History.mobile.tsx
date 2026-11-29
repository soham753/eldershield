import { HistoryDesktop, type HistoryPageProps } from './History.desktop';

export function HistoryMobile(props: HistoryPageProps) {
  return <HistoryDesktop {...props} />;
}
