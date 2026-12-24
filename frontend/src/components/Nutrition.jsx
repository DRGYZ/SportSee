import React, { memo } from "react";
import KeyDataCard from "./ui/KeyDataCard";
import { formatMeasure } from "../models/dashboardInsights";

const colors = { proteins: "#3B82F6", carbs: "#EAB308", lipids: "#EC4899" };

function Nutrition({ calories, breakdown: { parts, total }, shares }) {
  const percentages = [shares.proteinShare, shares.carbShare, shares.lipidShare];
  return (
    <aside className="panel keydata-column" aria-label="Bilan nutritionnel quotidien">
      <div className="nutrition-header-card">
        <p className="panel-kicker">Nutrition</p>
        <h2 className="panel-title">Apports quotidiens</h2>
        <p className="chart-adds">
          {total ? "Répartition de l’énergie calculée à partir des grammes."
            : "Les trois apports sont à zéro. Répartition indisponible."}
        </p>
        {total > 0 && (
          <div className="fuel-split-mini">
            <div className="fuel-split-bar" aria-hidden="true">
              {parts.map(({ type }, index) => (
                <span key={type} className="fuel-seg" style={{ width: percentages[index] + "%", background: colors[type] }} />
              ))}
            </div>
            <span className="fuel-split-caption tabular">
              {parts.map(({ label }, index) => label[0] + " " + percentages[index] + "%").join(" · ")}
            </span>
          </div>
        )}
      </div>
      <div className="macro-cards-list">
        <article className="keydata-card">
          <KeyDataCard label="Calories du profil" value={calories} unit="kcal" type="calories" />
        </article>
        {parts.map(({ label, type, grams }, index) => (
          <article className="keydata-card" key={type}>
            <KeyDataCard label={label} value={grams} unit="g" type={type}
              shareLabel={total ? percentages[index] + "%" : ""}
              barPercent={total ? percentages[index] : null} />
          </article>
        ))}
      </div>
      {total > 0 && (
        <details className="fuel-details tabular">
          <summary>Calcul des pourcentages</summary>
          <dl>
            {parts.map(({ label, type, grams, factor, energy }) => (
              <div key={type}>
                <dt>{label}</dt>
                <dd>{formatMeasure(grams)} g × {factor} kcal/g = {formatMeasure(energy)} kcal</dd>
              </div>
            ))}
          </dl>
          <p>Le calcul utilise un total de <strong>{formatMeasure(total)} kcal</strong>.
            Les pourcentages sont arrondis. Les calories du profil sont fournies séparément.</p>
        </details>
      )}
    </aside>
  );
}

export default memo(Nutrition);
