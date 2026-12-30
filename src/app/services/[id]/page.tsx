import { SERVICES_DATA } from "@/data/services";
import ServiceDetail from "./ServiceDetail";

export function generateStaticParams() {
  return [...SERVICES_DATA.map(({ id }) => ({ id })),
    { id: "social-media-management" }, { id: "digital-marketing" }];
}

export default async function ServiceDetailPage({ params }: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ServiceDetail id={id} />;
}
