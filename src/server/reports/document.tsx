import {
  Document,
  type DocumentProps,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import type { JSX, ReactElement } from "react";

import {
  reportKindLabels,
  severityLabels,
  type ReportSection,
  type ReportSnapshot,
  type SeveritySlice,
  type TableColumn,
  type TableRow,
} from "@/server/reports/snapshot";
import {
  fonts,
  layout,
  palette,
  severityColors,
  spacing,
  typography,
} from "@/server/reports/theme";

/**
 * Rendu d'un rapport en PDF.
 *
 * Un seul composant sait dessiner un document : les quatre rapports partagent
 * la même grammaire de sections, seule leur composition diffère. Ajouter un
 * cinquième type de rapport n'exigerait donc aucune ligne de mise en page.
 *
 * Les graphiques sont tracés avec les primitives du moteur PDF plutôt qu'avec
 * la bibliothèque de graphiques de l'interface : celle-ci produit du SVG via le
 * DOM, inaccessible côté serveur. Le résultat est vectoriel et déterministe,
 * sans capture d'image ni navigateur sans affichage.
 */

const styles = StyleSheet.create({
  coverPage: {
    backgroundColor: palette.brand,
    color: palette.paper,
    fontFamily: fonts.body,
    padding: spacing.page,
  },
  coverEyebrow: {
    color: palette.accent,
    fontFamily: fonts.bold,
    fontSize: typography.tiny,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  coverRule: {
    backgroundColor: palette.accent,
    height: 3,
    marginTop: 18,
    width: 64,
  },
  coverTitle: {
    fontFamily: fonts.bold,
    fontSize: typography.coverTitle,
    lineHeight: 1.2,
    marginTop: 18,
  },
  coverSubtitle: {
    color: palette.hairline,
    fontSize: typography.coverSubtitle,
    lineHeight: layout.lineHeight,
    marginTop: 10,
  },
  coverMetaBlock: {
    borderTopColor: "#1e3a5f",
    borderTopWidth: 1,
    marginTop: 30,
    paddingTop: 16,
  },
  coverMetaRow: {
    flexDirection: "row",
    marginBottom: 6,
  },
  coverMetaTerm: {
    color: palette.accent,
    fontFamily: fonts.bold,
    fontSize: typography.small,
    width: "34%",
  },
  coverMetaValue: {
    color: palette.paper,
    fontSize: typography.small,
    width: "66%",
  },
  coverFooter: {
    bottom: spacing.page,
    color: palette.hairline,
    fontSize: typography.tiny,
    left: spacing.page,
    lineHeight: layout.lineHeight,
    position: "absolute",
    right: spacing.page,
  },

  page: {
    backgroundColor: palette.paper,
    color: palette.body,
    fontFamily: fonts.body,
    fontSize: typography.body,
    paddingBottom: spacing.footer + spacing.page,
    paddingHorizontal: spacing.page,
    paddingTop: spacing.page,
  },
  runningHeader: {
    borderBottomColor: palette.hairline,
    borderBottomWidth: 1,
    color: palette.muted,
    flexDirection: "row",
    fontSize: typography.tiny,
    justifyContent: "space-between",
    marginBottom: spacing.section,
    paddingBottom: 6,
  },
  footer: {
    borderTopColor: palette.hairline,
    borderTopWidth: 1,
    bottom: spacing.page - 6,
    color: palette.muted,
    flexDirection: "row",
    fontSize: typography.tiny,
    justifyContent: "space-between",
    left: spacing.page,
    paddingTop: 6,
    position: "absolute",
    right: spacing.page,
  },

  heading1: {
    color: palette.ink,
    fontFamily: fonts.bold,
    fontSize: typography.heading1,
    marginBottom: spacing.block,
    marginTop: spacing.section,
  },
  heading1Rule: {
    backgroundColor: palette.accent,
    height: 2,
    marginBottom: spacing.block,
    marginTop: -4,
    width: 38,
  },
  heading2: {
    color: palette.ink,
    fontFamily: fonts.bold,
    fontSize: typography.heading2,
    marginBottom: spacing.tight + 2,
    marginTop: spacing.block + 3,
  },
  paragraph: {
    lineHeight: layout.lineHeight,
    marginBottom: spacing.block,
    textAlign: "justify",
  },

  metricsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: spacing.block,
  },
  metricCard: {
    backgroundColor: palette.surface,
    borderLeftColor: palette.accent,
    borderLeftWidth: 2,
    marginBottom: 6,
    marginRight: 6,
    minWidth: 96,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  metricLabel: {
    color: palette.muted,
    fontSize: typography.tiny,
    textTransform: "uppercase",
  },
  metricValue: {
    color: palette.ink,
    fontFamily: fonts.bold,
    fontSize: typography.metricValue,
    marginTop: 2,
  },
  metricHint: {
    color: palette.muted,
    fontSize: typography.tiny,
    marginTop: 1,
  },

  definitionRow: {
    borderBottomColor: palette.surfaceStrong,
    borderBottomWidth: 1,
    flexDirection: "row",
    paddingVertical: 4,
  },
  definitionTerm: {
    color: palette.muted,
    fontFamily: fonts.bold,
    fontSize: typography.small,
    width: "30%",
  },
  definitionValue: {
    fontSize: typography.small,
    width: "70%",
  },

  distributionTitle: {
    color: palette.muted,
    fontFamily: fonts.bold,
    fontSize: typography.tiny,
    marginBottom: 6,
    textTransform: "uppercase",
  },
  distributionBar: {
    flexDirection: "row",
    height: 14,
    marginBottom: 8,
    width: "100%",
  },
  distributionEmpty: {
    backgroundColor: palette.surfaceStrong,
    height: 14,
    marginBottom: 8,
    width: "100%",
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  legendItem: {
    alignItems: "center",
    flexDirection: "row",
    marginBottom: 3,
    marginRight: 14,
  },
  legendSwatch: {
    height: 7,
    marginRight: 4,
    width: 7,
  },
  legendText: {
    fontSize: typography.tiny,
  },

  tableTitle: {
    color: palette.muted,
    fontFamily: fonts.oblique,
    fontSize: typography.small,
    marginBottom: spacing.tight,
  },
  tableHeader: {
    backgroundColor: palette.brand,
    flexDirection: "row",
  },
  tableHeaderCell: {
    color: palette.paper,
    fontFamily: fonts.bold,
    fontSize: typography.tiny,
    paddingHorizontal: 5,
    paddingVertical: 5,
  },
  tableRow: {
    borderBottomColor: palette.surfaceStrong,
    borderBottomWidth: 1,
    flexDirection: "row",
  },
  tableRowAlternate: {
    backgroundColor: palette.surface,
  },
  tableCell: {
    fontSize: typography.tiny,
    lineHeight: 1.35,
    paddingHorizontal: 5,
    paddingVertical: 4,
  },
  tableSeverityMarker: {
    bottom: 0,
    position: "absolute",
    top: 0,
    width: 2,
  },
  tableEmpty: {
    backgroundColor: palette.surface,
    color: palette.muted,
    fontFamily: fonts.oblique,
    fontSize: typography.small,
    padding: 10,
  },

  findingBlock: {
    borderLeftWidth: 3,
    marginBottom: spacing.block + 3,
    paddingLeft: 9,
  },
  findingTitle: {
    color: palette.ink,
    fontFamily: fonts.bold,
    fontSize: typography.heading2,
    marginBottom: 5,
  },
  findingGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 5,
  },
  findingGridItem: {
    marginBottom: 3,
    paddingRight: 8,
    width: "25%",
  },
  findingGridTerm: {
    color: palette.muted,
    fontSize: typography.tiny,
    textTransform: "uppercase",
  },
  findingGridValue: {
    fontSize: typography.small,
  },
  findingParagraphTerm: {
    color: palette.accent,
    fontFamily: fonts.bold,
    fontSize: typography.tiny,
    marginBottom: 1,
    marginTop: 4,
    textTransform: "uppercase",
  },
  findingParagraphValue: {
    fontSize: typography.small,
    lineHeight: layout.lineHeight,
    textAlign: "justify",
  },

  aiBlock: {
    backgroundColor: palette.aiSurface,
    borderLeftColor: palette.aiBorder,
    borderLeftWidth: 3,
    marginBottom: spacing.block + 3,
    padding: 9,
  },
  aiBadge: {
    color: palette.aiInk,
    fontFamily: fonts.bold,
    fontSize: typography.tiny,
    letterSpacing: 1,
    marginBottom: 3,
    textTransform: "uppercase",
  },
  aiTitle: {
    color: palette.aiInk,
    fontFamily: fonts.bold,
    fontSize: typography.small,
    marginBottom: 3,
  },
  aiParagraph: {
    fontSize: typography.small,
    lineHeight: layout.lineHeight,
    marginBottom: 3,
    textAlign: "justify",
  },
  aiFooter: {
    color: palette.aiInk,
    fontFamily: fonts.oblique,
    fontSize: typography.tiny,
    marginTop: 3,
  },

  noticeWarning: {
    backgroundColor: palette.warningSurface,
    borderLeftColor: palette.warningBorder,
    borderLeftWidth: 3,
    marginBottom: spacing.block,
    padding: 9,
  },
  noticeNeutral: {
    backgroundColor: palette.surface,
    borderLeftColor: palette.muted,
    borderLeftWidth: 3,
    marginBottom: spacing.block,
    padding: 9,
  },
  noticeWarningText: {
    color: palette.warningInk,
    fontSize: typography.small,
    lineHeight: layout.lineHeight,
  },
  noticeNeutralText: {
    color: palette.body,
    fontSize: typography.small,
    lineHeight: layout.lineHeight,
  },
});

/** Date lisible sans dépendre du fuseau du serveur. */
function frenchDate(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(iso));
}

function Distribution({
  slices,
  title,
}: {
  slices: SeveritySlice[];
  title: string;
}): JSX.Element {
  const total = slices.reduce((sum, slice) => sum + slice.count, 0);
  const present = slices.filter((slice) => slice.count > 0);

  return (
    <View style={{ marginBottom: spacing.block }} wrap={false}>
      <Text style={styles.distributionTitle}>{title}</Text>

      {total === 0 ? (
        <View style={styles.distributionEmpty} />
      ) : (
        <View style={styles.distributionBar}>
          {present.map((slice) => (
            <View
              key={slice.severity}
              style={{
                backgroundColor: severityColors[slice.severity],
                width: `${(slice.count / total) * 100}%`,
              }}
            />
          ))}
        </View>
      )}

      <View style={styles.legendRow}>
        {slices.map((slice) => (
          <View key={slice.severity} style={styles.legendItem}>
            <View
              style={[
                styles.legendSwatch,
                { backgroundColor: severityColors[slice.severity] },
              ]}
            />
            <Text style={styles.legendText}>
              {severityLabels[slice.severity]} : {slice.count}
            </Text>
          </View>
        ))}
      </View>

      {total === 0 ? (
        <Text style={[styles.legendText, { color: palette.muted }]}>
          Aucun constat à répartir.
        </Text>
      ) : null}
    </View>
  );
}

function TableBlock({
  columns,
  emptyLabel,
  rows,
  title,
}: {
  columns: TableColumn[];
  emptyLabel: string;
  rows: TableRow[];
  title?: string;
}): JSX.Element {
  return (
    <View style={{ marginBottom: spacing.block }}>
      {title === undefined ? null : (
        <Text style={styles.tableTitle}>{title}</Text>
      )}

      {rows.length === 0 ? (
        <Text style={styles.tableEmpty}>{emptyLabel}</Text>
      ) : (
        <View>
          {/*
           * `fixed` réinscrit la ligne d'entête en haut de chaque page que le
           * tableau traverse : un lecteur qui tourne la page conserve le nom
           * des colonnes sous les yeux.
           */}
          <View fixed style={styles.tableHeader}>
            {columns.map((column) => (
              <Text
                key={column.label}
                style={[
                  styles.tableHeaderCell,
                  {
                    textAlign: column.align ?? "left",
                    width: `${column.width}%`,
                  },
                ]}
              >
                {column.label}
              </Text>
            ))}
          </View>

          {rows.map((row, rowIndex) => (
            <View
              key={`${rowIndex}-${row.cells[0] ?? ""}`}
              style={[
                styles.tableRow,
                ...(rowIndex % 2 === 1 ? [styles.tableRowAlternate] : []),
              ]}
              wrap={false}
            >
              {row.severity === undefined ? null : (
                <View
                  style={[
                    styles.tableSeverityMarker,
                    { backgroundColor: severityColors[row.severity] },
                  ]}
                />
              )}
              {columns.map((column, columnIndex) => (
                <Text
                  key={column.label}
                  style={[
                    styles.tableCell,
                    {
                      textAlign: column.align ?? "left",
                      width: `${column.width}%`,
                    },
                  ]}
                >
                  {row.cells[columnIndex] ?? ""}
                </Text>
              ))}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function Section({ section }: { section: ReportSection }): JSX.Element | null {
  switch (section.kind) {
    case "pageBreak":
      return <View break />;

    case "heading":
      return section.level === 1 ? (
        <View wrap={false}>
          <Text style={styles.heading1}>{section.text}</Text>
          <View style={styles.heading1Rule} />
        </View>
      ) : (
        <Text style={styles.heading2}>{section.text}</Text>
      );

    case "paragraph":
      return <Text style={styles.paragraph}>{section.text}</Text>;

    case "metrics":
      return (
        <View style={styles.metricsRow} wrap={false}>
          {section.items.map((item) => (
            <View key={item.label} style={styles.metricCard}>
              <Text style={styles.metricLabel}>{item.label}</Text>
              <Text style={styles.metricValue}>{item.value}</Text>
              {item.hint === undefined ? null : (
                <Text style={styles.metricHint}>{item.hint}</Text>
              )}
            </View>
          ))}
        </View>
      );

    case "definitions":
      return (
        <View style={{ marginBottom: spacing.block }}>
          {section.items.map((entry) => (
            <View key={entry.term} style={styles.definitionRow} wrap={false}>
              <Text style={styles.definitionTerm}>{entry.term}</Text>
              <Text style={styles.definitionValue}>{entry.value}</Text>
            </View>
          ))}
        </View>
      );

    case "distribution":
      return <Distribution slices={section.slices} title={section.title} />;

    case "table":
      return (
        <TableBlock
          columns={section.columns}
          emptyLabel={section.emptyLabel}
          rows={section.rows}
          title={section.title}
        />
      );

    case "finding":
      /*
       * L'entête d'un constat — titre et grille d'identification — ne doit
       * jamais être séparée de son contenu. Les paragraphes longs peuvent en
       * revanche légitimement se poursuivre sur la page suivante.
       */
      return (
        <View
          style={[
            styles.findingBlock,
            { borderLeftColor: severityColors[section.severity] },
          ]}
        >
          <View wrap={false}>
            <Text style={styles.findingTitle}>{section.title}</Text>
            <View style={styles.findingGrid}>
              {section.details.map((entry) => (
                <View key={entry.term} style={styles.findingGridItem}>
                  <Text style={styles.findingGridTerm}>{entry.term}</Text>
                  <Text style={styles.findingGridValue}>{entry.value}</Text>
                </View>
              ))}
            </View>
          </View>

          {section.paragraphs.map((entry) => (
            <View key={entry.term}>
              <Text style={styles.findingParagraphTerm}>{entry.term}</Text>
              <Text style={styles.findingParagraphValue}>{entry.value}</Text>
            </View>
          ))}
        </View>
      );

    case "ai":
      return (
        <View style={styles.aiBlock}>
          <Text style={styles.aiBadge}>Généré par IA</Text>
          <Text style={styles.aiTitle}>{section.title}</Text>
          {section.paragraphs.map((paragraph, index) => (
            <Text key={index} style={styles.aiParagraph}>
              {paragraph}
            </Text>
          ))}
          <Text style={styles.aiFooter}>
            Produit par {section.provider} —{" "}
            {section.humanValidated
              ? "relu et validé par un analyste."
              : "non relu par un analyste à ce jour."}
          </Text>
        </View>
      );

    case "notice":
      return section.tone === "warning" ? (
        <View style={styles.noticeWarning} wrap={false}>
          <Text style={styles.noticeWarningText}>{section.text}</Text>
        </View>
      ) : (
        <View style={styles.noticeNeutral} wrap={false}>
          <Text style={styles.noticeNeutralText}>{section.text}</Text>
        </View>
      );
  }
}

function CoverPage({ snapshot }: { snapshot: ReportSnapshot }): JSX.Element {
  const { header } = snapshot;

  const meta: Array<[string, string]> = [
    ["Organisation", header.organizationName],
    ["Périmètre", header.scopeLabel],
    ...(header.assetLabel === null
      ? []
      : ([["Actif", header.assetLabel]] as Array<[string, string]>)),
    ["Auteur", header.authorLabel],
    ["Date de génération", frenchDate(header.generatedAtIso)],
    [
      "Confidentialité",
      snapshot.anonymised
        ? "Anonymisé — alias uniquement"
        : "Interne — noms d’actifs visibles",
    ],
  ];

  return (
    <Page size="A4" style={styles.coverPage}>
      <Text style={styles.coverEyebrow}>ClevoGuard · Diffusion restreinte</Text>
      <View style={styles.coverRule} />
      <Text style={styles.coverTitle}>{header.title}</Text>
      <Text style={styles.coverSubtitle}>{header.subtitle}</Text>

      <View style={styles.coverMetaBlock}>
        {meta.map(([term, value]) => (
          <View key={term} style={styles.coverMetaRow}>
            <Text style={styles.coverMetaTerm}>{term}</Text>
            <Text style={styles.coverMetaValue}>{value}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.coverFooter}>
        Ce document est un support d’aide à la décision. Il décrit des
        faiblesses exploitables et ne doit être transmis qu’aux destinataires
        habilités. Les mentions de validation humaine et de contenu généré par
        intelligence artificielle figurent en fin de rapport.
      </Text>
    </Page>
  );
}

/**
 * Construit l'arbre du document.
 *
 * Le moteur exige que la racine soit un `Document` : la fonction renvoie donc
 * directement cet élément, plutôt qu'un composant qui l'envelopperait. Un
 * emballage supplémentaire masquerait le type attendu par le moteur de rendu.
 */
export function reportDocument(
  snapshot: ReportSnapshot,
): ReactElement<DocumentProps> {
  const { header } = snapshot;

  return (
    <Document
      author={header.authorLabel}
      creator="ClevoGuard"
      producer="ClevoGuard"
      subject={header.subtitle}
      title={`${header.title} — ${header.scopeLabel}`}
    >
      <CoverPage snapshot={snapshot} />

      <Page size="A4" style={styles.page}>
        <View fixed style={styles.runningHeader}>
          <Text>ClevoGuard · {reportKindLabels[header.kind]}</Text>
          <Text>{header.scopeLabel}</Text>
        </View>

        {snapshot.sections.map((section, index) => (
          <Section key={index} section={section} />
        ))}

        <View fixed style={styles.footer}>
          <Text>
            {snapshot.anonymised ? "Anonymisé" : "Interne"} ·{" "}
            {frenchDate(header.generatedAtIso)}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} sur ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}
