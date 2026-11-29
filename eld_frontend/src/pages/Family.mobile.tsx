import { FamilyDesktop, type FamilyPageProps } from './Family.desktop';

export function FamilyMobile(props: FamilyPageProps) {
  return <FamilyDesktop {...props} />;
}
