type BrowserSubscription = { toJSON(): PushSubscriptionJSON; options?: { applicationServerKey: ArrayBuffer | null } };
type BrowserRegistration = { pushManager: { getSubscription(): Promise<BrowserSubscription | null>; subscribe(options: PushSubscriptionOptionsInit): Promise<BrowserSubscription> } };
type PushEnvironment = {
  supported: boolean;
  requestPermission(): Promise<NotificationPermission>;
  registerWorker(): Promise<BrowserRegistration>;
  saveSubscription(subscription: PushSubscriptionJSON): Promise<void>;
};

/** Must be called from an explicit button click. Never changes farm records. */
export async function enableFarmPush(publicKey: Uint8Array<ArrayBuffer>, environment: PushEnvironment): Promise<"enabled" | "unsupported" | "denied"> {
  if (!environment.supported) return "unsupported";
  if (await environment.requestPermission() !== "granted") return "denied";
  const registration = await environment.registerWorker();
  const existing = await registration.pushManager.getSubscription();
  const existingKey = existing?.options?.applicationServerKey;
  if (existingKey) {
    const bytes = new Uint8Array(existingKey);
    if (bytes.length !== publicKey.length || bytes.some((byte, index) => byte !== publicKey[index])) {
      throw new Error("This device has a subscription for another notification key. Disable its old subscription before trying again.");
    }
  }
  const subscription = existing ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
  await environment.saveSubscription(subscription.toJSON());
  return "enabled";
}
