"use client";

import { useEffect, useState } from "react";

type Connection = {
  id: string;
  name: string;
  connected: boolean;
  status: string;
  detail: string;
};

export default function ConnectionsPage() {
  const [connections, setConnections] = useState<Connection[]>([]);

  useEffect(() => {
    fetch("/api/connections")
      .then((response) => response.json())
      .then((payload) => setConnections(payload.connections || []));
  }, []);

  return (
    <div>
      <h1>Connections</h1>
      <p className="lede">
        Each client connects their own accounts. Keys stay on the server and
        never appear in the browser.
      </p>
      <div className="connection-grid">
        {connections.map((item) => (
          <article className="card" key={item.id} data-testid={`connection-${item.id}`}>
            <strong>{item.name}</strong>
            <p>
              <span className={`status-pill ${item.connected ? "on" : "off"}`}>
                {item.connected ? "Connected" : "Not connected"}
              </span>
            </p>
            <p className="muted">{item.detail}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
