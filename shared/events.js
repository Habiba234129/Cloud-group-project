const { EventBridgeClient, PutEventsCommand } = require('@aws-sdk/client-eventbridge');
const eb = new EventBridgeClient({});
async function publish(source, detailType, detail) {
    try { await eb.send(new PutEventsCommand({ Entries: [{ EventBusName:process.env.EVENT_BUS,
        Source: source, DetailType: detailType, Detail: JSON.stringify(detail) }] })); }
        catch (e) { console.error(JSON.stringify({ level: 'warn', msg: 'event publish failed', detailType })); }
}
module.exports = { publish };