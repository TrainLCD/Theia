import { Container, getContainer } from "@cloudflare/containers";

export class Theia extends Container {
  defaultPort = 3000;
  sleepAfter = "10m";

  constructor(ctx, env) {
    super(ctx, env);
    this.envVars = {};
    for (const key of [
      "AUTH_USERNAME",
      "AUTH_PASSWORD",
      "THQ_OBSERVER_TOKEN",
      "THQ_WS_URL",
      "THQ_GRAPHQL_URL",
      "THQ_SUBSCRIBE_DEVICE",
      "TRAINLCD_GRAPHQL_URL",
      "TYPESAFE_API_KEY",
    ]) {
      if (env[key]) this.envVars[key] = env[key];
    }
  }
}

export default {
  fetch(request, env) {
    return getContainer(env.THEIA, "theia").fetch(request);
  },
};
