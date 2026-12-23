import styles from "./Awards.module.css";

const awards = [
  ["Best Delegate", "For exceptional leadership in committee"],
  ["Outstanding Delegate", "For persuasive debate and skilful negotiation"],
  ["Honourable Mention", "For thoughtful contributions to debate"],
  ["Best Position Paper", "For clear arguments and well-researched policy"],
  ["Best Delegation", "For collective excellence across committees"],
  ["Outstanding Delegation", "For consistently strong team performance"],
  ["Top Ambassador", "For the most paid delegate registrations in Tier 1"],
];

export default function Awards() {
  return (
    <section className={styles.awards} id="awards" aria-labelledby="awards-title">
      <div className="wrap">
        <p className={styles.label}>Maarif MUN</p>
        <h2 id="awards-title">Awards &amp; Recognition</h2>
        <ul>
          {awards.map(([title, description]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
