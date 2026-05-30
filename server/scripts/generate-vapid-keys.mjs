import webpush from "web-push";

const vapidKeys = webpush.generateVAPIDKeys();

console.log("\n=== Web Push VAPID Keys ===\n");
console.log(`WEB_PUSH_PUBLIC_KEY=${vapidKeys.publicKey}`);
console.log(`WEB_PUSH_PRIVATE_KEY=${vapidKeys.privateKey}`);
console.log("\nAdd these to your .env file and restart the server.\n");
