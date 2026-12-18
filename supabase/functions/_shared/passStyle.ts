export const passDefaults = {
  delegateTitle: "Delegate pass", observerTitle: "Observer pass",
  entryNote: "Present this pass and original proof of age at entry. Valid for the named holder only.",
  emailFooter: "Conference Secretariat · Hayatabad Campus, Peshawar",
  colours: { UNSC:"#204B93", WHO:"#006F83", CC:"#9B303E", PNA:"#12634D", UNHRC:"#694397", UNW:"#A02D67", FIFA:"#875209", Observer:"#44536B", Other:"#113C60" }
};
export function passColour(committee:string, colours:Record<string,string>) {
  const hex = colours[committee] || colours.Other;
  return /^#[a-f0-9]{6}$/i.test(hex) ? hex : "#113C60";
}
export function contrast(hex:string) {
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b > .18 ? "#000000" : "#ffffff";
}
