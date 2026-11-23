"use client";

import { Tabs } from "@base-ui/react/tabs";

export default function TabsProbe() {
  return (
    <Tabs.Root
      defaultValue="a"
      onValueChange={(value) => console.log("VALUE CHANGED ->", value)}
      style={{ padding: 40 }}
    >
      <Tabs.List>
        <Tabs.Tab value="a">A</Tabs.Tab>
        <Tabs.Tab value="b">B</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="a">Panel A</Tabs.Panel>
      <Tabs.Panel value="b">Panel B</Tabs.Panel>
    </Tabs.Root>
  );
}
