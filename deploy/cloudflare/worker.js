import { Container, getContainer } from "@cloudflare/containers";

export class Theia extends Container {
  defaultPort = 3000;
  sleepAfter = "10m";
  readiness;

  constructor(ctx, env) {
    super(ctx, env);
    this.envVars = {};
    for (const key of [
      "AUTH_USERNAME",
      "AUTH_PASSWORD",
      "THQ_OBSERVER_TOKEN",
      "THQ_EVENTS_AUTH_TOKEN",
      "THQ_WS_URL",
      "THQ_GRAPHQL_URL",
      "THQ_SUBSCRIBE_DEVICE",
      "TRAINLCD_GRAPHQL_URL",
      "TYPESAFE_API_KEY",
    ]) {
      if (env[key]) this.envVars[key] = env[key];
    }
  }

  async preparePort() {
    if (this.ctx.container.running) {
      try {
        await this.waitForPort({ portToCheck: this.defaultPort, retries: 5, waitInterval: 400 });
        return;
      } catch (error) {
        // After a stop or rollout, the runtime can still report a running VM
        // even though its HTTP listener or the VM itself is gone.
        if (!/container is not (listening|running)/i.test(String(error))) throw error;
        await this.destroy();
      }
    }
    await this.startAndWaitForPorts(this.defaultPort, {
      instanceGetTimeoutMS: 30_000,
      portReadyTimeoutMS: 60_000,
    });
  }

  async fetch(request) {
    // Share startup across requests and forward each original body only once.
    this.readiness ??= this.preparePort().finally(() => {
      this.readiness = undefined;
    });
    await this.readiness;
    return this.containerFetch(request, this.defaultPort);
  }
}

export default {
  fetch(request, env) {
    return getContainer(env.THEIA, "theia").fetch(request);
  },
};
