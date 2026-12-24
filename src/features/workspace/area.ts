export async function activateArea(client: any, workspaceId: string, area: string) {
  return client.activateSession({
    workspaceId,
    area,
    thread: area === 'roleplay' ? 'roleplay' : 'chat',
  });
}

export function areaCapability(area: string) {
  return area === 'chat' || area === 'roleplay' ? 'full' : 'shell';
}
