import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ClusterRequest {
  keywords: string[];
  config: {
    method: 'kmeans' | 'hdbscan';
    numClusters?: number;
    minClusterSize: number;
    model: 'text-embedding-3-small' | 'text-embedding-3-large';
    apiKey: string;
    extractEntities?: boolean;
    businessContext?: string;
  };
}

async function generateEmbeddings(keywords: string[], model: string, apiKey: string) {
  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      input: keywords,
      model: model,
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.statusText}`);
  }

  const data = await response.json();
  return data.data.map((item: any) => item.embedding);
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    magnitudeA += a[i] * a[i];
    magnitudeB += b[i] * b[i];
  }

  return dotProduct / (Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB));
}

function kMeansClustering(embeddings: number[][], k?: number): number[] {
  const n = embeddings.length;

  if (!k) {
    k = Math.min(Math.max(2, Math.floor(Math.sqrt(n / 2))), 20);
  }

  let centroids: number[][] = [];
  const randomIndices = new Set<number>();
  while (randomIndices.size < k) {
    randomIndices.add(Math.floor(Math.random() * n));
  }
  centroids = Array.from(randomIndices).map(i => [...embeddings[i]]);

  let clusters = new Array(n).fill(0);
  let changed = true;
  let iterations = 0;
  const maxIterations = 100;

  while (changed && iterations < maxIterations) {
    changed = false;
    iterations++;

    for (let i = 0; i < n; i++) {
      let maxSimilarity = -Infinity;
      let bestCluster = 0;

      for (let j = 0; j < k; j++) {
        const similarity = cosineSimilarity(embeddings[i], centroids[j]);
        if (similarity > maxSimilarity) {
          maxSimilarity = similarity;
          bestCluster = j;
        }
      }

      if (clusters[i] !== bestCluster) {
        clusters[i] = bestCluster;
        changed = true;
      }
    }

    for (let j = 0; j < k; j++) {
      const clusterPoints = embeddings.filter((_, i) => clusters[i] === j);
      if (clusterPoints.length > 0) {
        const dim = embeddings[0].length;
        const newCentroid = new Array(dim).fill(0);

        for (const point of clusterPoints) {
          for (let d = 0; d < dim; d++) {
            newCentroid[d] += point[d];
          }
        }

        for (let d = 0; d < dim; d++) {
          newCentroid[d] /= clusterPoints.length;
        }

        centroids[j] = newCentroid;
      }
    }
  }

  return clusters;
}

async function generateSingleClusterLabel(clusterKeywords: string[], apiKey: string, level: 'main' | 'sub' | 'semantic'): Promise<string> {
  const sampleSize = Math.min(10, clusterKeywords.length);
  const sample = clusterKeywords.slice(0, sampleSize);

  let prompt = '';
  if (level === 'main') {
    prompt = `Geef een zeer breed, algemeen thema (1-2 woorden) voor deze zoekwoorden. Denk aan de meest algemene categorie. Antwoord alleen met de naam:\n\n${sample.join('\n')}`;
  } else if (level === 'sub') {
    prompt = `Geef een beschrijvende naam (2-4 woorden) voor deze groep zoekwoorden. Wees specifieker dan algemeen thema maar niet te gedetailleerd. Antwoord alleen met de naam:\n\n${sample.join('\n')}`;
  } else {
    prompt = `Geef een specifieke, gedetailleerde naam (3-5 woorden) voor deze groep zoekwoorden. Vang de exacte intentie. Antwoord alleen met de naam:\n\n${sample.join('\n')}`;
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'user',
          content: prompt
        }],
        temperature: 0.3,
        max_tokens: 20,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.choices[0].message.content.trim();
    } else {
      const sorted = clusterKeywords.sort((a, b) => a.length - b.length);
      return sorted[0];
    }
  } catch (error) {
    const sorted = clusterKeywords.sort((a, b) => a.length - b.length);
    return sorted[0];
  }
}

async function generateClusterLabels(keywords: string[], clusterIds: number[], apiKey: string): Promise<Record<number, string>> {
  const clusters: Record<number, string[]> = {};

  clusterIds.forEach((clusterId, index) => {
    if (!clusters[clusterId]) {
      clusters[clusterId] = [];
    }
    clusters[clusterId].push(keywords[index]);
  });

  const clusterEntries = Object.entries(clusters);
  const labelPromises = clusterEntries.map(([clusterId, clusterKeywords]) =>
    generateSingleClusterLabel(clusterKeywords, apiKey, 'main').then(label => [parseInt(clusterId), label] as const)
  );

  const labelResults = await Promise.all(labelPromises);
  const labels: Record<number, string> = {};
  labelResults.forEach(([clusterId, label]) => {
    labels[clusterId] = label;
  });

  return labels;
}

async function generateMultipleLabels(labelTasks: Array<{ type: 'main' | 'sub' | 'semantic', id: number, keywords: string[] }>, apiKey: string): Promise<string[]> {
  const promises = labelTasks.map(task =>
    generateSingleClusterLabel(task.keywords, apiKey, task.type)
  );
  return Promise.all(promises);
}

async function extractEntity(keyword: string, apiKey: string): Promise<string> {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'system',
          content: 'Je extraheert de hoofdentiteit uit zoekwoorden en classificeert het type. Formaat: "entiteit (type)". Types: persoon, product, organisatie/bedrijf, merk, plaats, symptoom, ziekte, concept, gebeurtenis, etc. Bij geen duidelijke entiteit: "n/a".'
        }, {
          role: 'user',
          content: keyword
        }],
        temperature: 0.1,
        max_tokens: 20,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      const entity = data.choices[0].message.content.trim().toLowerCase();
      return (entity === 'n/a' || entity === 'geen' || entity === 'nvt') ? '' : entity;
    }
    return '';
  } catch (error) {
    return '';
  }
}

async function extractEntities(keywords: string[], apiKey: string): Promise<string[]> {
  const batchSize = 10;
  const results: string[] = [];

  for (let i = 0; i < keywords.length; i += batchSize) {
    const batch = keywords.slice(i, i + batchSize);

    try {
      const batchResults = await Promise.all(batch.map(kw => extractEntity(kw, apiKey)));
      results.push(...batchResults);
    } catch (error) {
      console.error(`Entity extraction batch ${i}-${i+batchSize} failed:`, error);
      results.push(...new Array(batch.length).fill(''));
    }

    if (i + batchSize < keywords.length) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  return results;
}

async function scoreRelevance(keyword: string, businessContext: string, apiKey: string): Promise<string> {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'system',
          content: `Je beoordeelt de relevantie van zoekwoorden voor een specifieke business. Geef een score: "Zeer belangrijk", "Belangrijk", "Gemiddeld", "Laag belangrijk", of "Niet belangrijk".`
        }, {
          role: 'user',
          content: `Business: ${businessContext}\n\nZoekwoord: ${keyword}\n\nHoe relevant is dit zoekwoord voor deze business?`
        }],
        temperature: 0.2,
        max_tokens: 10,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.choices[0].message.content.trim();
    }
    return 'Onbekend';
  } catch (error) {
    return 'Onbekend';
  }
}

async function scoreRelevances(keywords: string[], businessContext: string, apiKey: string): Promise<string[]> {
  const batchSize = 10;
  const results: string[] = [];

  for (let i = 0; i < keywords.length; i += batchSize) {
    const batch = keywords.slice(i, i + batchSize);

    try {
      const batchResults = await Promise.all(batch.map(kw => scoreRelevance(kw, businessContext, apiKey)));
      results.push(...batchResults);
    } catch (error) {
      console.error(`Relevance scoring batch ${i}-${i+batchSize} failed:`, error);
      results.push(...new Array(batch.length).fill(''));
    }

    if (i + batchSize < keywords.length) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  return results;
}

async function detectIntent(keyword: string, apiKey: string): Promise<string> {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'system',
          content: `Classificeer de zoekintentie. Kies één categorie:\n\nInformationeel\nCommercieel onderzoek\nTransactioneel\nNavigatiegericht\nLokaal\nProbleemgericht (symptoom/klacht)\nHow-to / DIY\nPrijs / Kosten\nReviews / Ervaringen\nVergelijking (vs/verschil/beste)\nProduct-specifiek (merk + product)\nCategorie / generiek\nSeizoensgebonden / tijdelijk\nInspiratie / ideeën\nEducatief / onderzoek / statistieken\nNieuws / trends\nNavigatie binnen site (contact, klantenservice)\n\nAntwoord met alleen de categorie naam.`
        }, {
          role: 'user',
          content: `Zoekwoord: ${keyword}`
        }],
        temperature: 0.1,
        max_tokens: 15,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.choices[0].message.content.trim();
    }
    console.error(`Intent detection failed for "${keyword}":`, response.status);
    return '';
  } catch (error) {
    console.error(`Intent detection error for "${keyword}":`, error);
    return '';
  }
}

async function detectIntents(keywords: string[], apiKey: string): Promise<string[]> {
  const batchSize = 10;
  const results: string[] = [];

  for (let i = 0; i < keywords.length; i += batchSize) {
    const batch = keywords.slice(i, i + batchSize);

    try {
      const batchResults = await Promise.all(batch.map(kw => detectIntent(kw, apiKey)));
      results.push(...batchResults);
      console.log(`Intent batch ${i}-${Math.min(i+batchSize, keywords.length)} completed`);
    } catch (error) {
      console.error(`Intent batch ${i}-${i+batchSize} failed:`, error);
      // Retry individually for failed batch
      const retryResults = [];
      for (const kw of batch) {
        try {
          await new Promise(resolve => setTimeout(resolve, 500));
          const result = await detectIntent(kw, apiKey);
          retryResults.push(result);
        } catch {
          retryResults.push('');
        }
      }
      results.push(...retryResults);
    }

    if (i + batchSize < keywords.length) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  return results;
}

async function detectQueryClass(keyword: string, apiKey: string): Promise<string> {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'system',
          content: `Classificeer de query volgens Google's rq_semantic_query_class. Kies één:\n\nSHORT_FACT - korte feitelijke vraag met specifiek antwoord\nOTHER - algemene vraag zonder specifieke categorie\nCOMPARISON - vergelijkingen tussen twee dingen\nCONSEQUENCE - wat gebeurt er als/gevolgen\nREASON - waarom/reden vragen\nDEFINITION - wat is/definitie vragen\nINSTRUCTION - hoe te/instructies/beste manier\nBOOL - ja/nee vraag (kan ik/is het mogelijk)\n\nAntwoord met alleen de categorie naam.`
        }, {
          role: 'user',
          content: `Query: ${keyword}`
        }],
        temperature: 0.1,
        max_tokens: 10,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.choices[0].message.content.trim();
    }
    return '';
  } catch (error) {
    return '';
  }
}

async function detectQueryClasses(keywords: string[], apiKey: string): Promise<string[]> {
  const batchSize = 10;
  const results: string[] = [];

  for (let i = 0; i < keywords.length; i += batchSize) {
    const batch = keywords.slice(i, i + batchSize);

    try {
      const batchResults = await Promise.all(batch.map(kw => detectQueryClass(kw, apiKey)));
      results.push(...batchResults);
      console.log(`Query class batch ${i}-${Math.min(i+batchSize, keywords.length)} completed`);
    } catch (error) {
      console.error(`Query class batch ${i}-${i+batchSize} failed:`, error);
      // Retry individually for failed batch
      const retryResults = [];
      for (const kw of batch) {
        try {
          await new Promise(resolve => setTimeout(resolve, 500));
          const result = await detectQueryClass(kw, apiKey);
          retryResults.push(result);
        } catch {
          retryResults.push('');
        }
      }
      results.push(...retryResults);
    }

    if (i + batchSize < keywords.length) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  return results;
}

async function detectBrand(keyword: string, apiKey: string): Promise<string> {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'system',
          content: 'Bepaal of deze query een merknaam bevat. Antwoord alleen met "Ja" of "Nee".'
        }, {
          role: 'user',
          content: `Query: ${keyword}`
        }],
        temperature: 0.1,
        max_tokens: 3,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.choices[0].message.content.trim();
    }
    return '';
  } catch (error) {
    return '';
  }
}

async function detectBrands(keywords: string[], apiKey: string): Promise<string[]> {
  const batchSize = 10;
  const results: string[] = [];

  for (let i = 0; i < keywords.length; i += batchSize) {
    const batch = keywords.slice(i, i + batchSize);

    try {
      const batchResults = await Promise.all(batch.map(kw => detectBrand(kw, apiKey)));
      results.push(...batchResults);
      console.log(`Brand detection batch ${i}-${Math.min(i+batchSize, keywords.length)} completed`);
    } catch (error) {
      console.error(`Brand detection batch ${i}-${i+batchSize} failed:`, error);
      // Retry individually for failed batch
      const retryResults = [];
      for (const kw of batch) {
        try {
          await new Promise(resolve => setTimeout(resolve, 500));
          const result = await detectBrand(kw, apiKey);
          retryResults.push(result);
        } catch {
          retryResults.push('');
        }
      }
      results.push(...retryResults);
    }

    if (i + batchSize < keywords.length) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  return results;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { keywords, config }: ClusterRequest = await req.json();

    if (!keywords || keywords.length < 2) {
      return new Response(
        JSON.stringify({ error: 'Minimaal 2 keywords vereist' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    if (!config.apiKey || !config.apiKey.startsWith('sk-')) {
      return new Response(
        JSON.stringify({ error: 'Geldige OpenAI API key vereist' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    const embeddings = await generateEmbeddings(keywords, config.model, config.apiKey);

    const mainNumClusters = Math.max(3, Math.floor(config.numClusters / 3));
    const mainClusterIds = kMeansClustering(embeddings, mainNumClusters);

    const subClusterIds = new Array(keywords.length).fill(0);
    const semanticClusterIds = new Array(keywords.length).fill(0);

    const mainClusters: Record<number, number[]> = {};
    mainClusterIds.forEach((clusterId, index) => {
      if (!mainClusters[clusterId]) {
        mainClusters[clusterId] = [];
      }
      mainClusters[clusterId].push(index);
    });

    let globalSubId = 0;
    let globalSemanticId = 0;

    const labelTasks: Array<{ type: 'main' | 'sub' | 'semantic', id: number, keywords: string[] }> = [];

    for (const [mainClusterId, mainIndices] of Object.entries(mainClusters)) {
      const clusterKeywords = mainIndices.map(i => keywords[i]);
      labelTasks.push({ type: 'main', id: parseInt(mainClusterId), keywords: clusterKeywords });

      if (mainIndices.length < 10) {
        for (const idx of mainIndices) {
          subClusterIds[idx] = globalSubId;
          semanticClusterIds[idx] = globalSemanticId;
        }
        labelTasks.push({ type: 'sub', id: globalSubId, keywords: clusterKeywords });
        labelTasks.push({ type: 'semantic', id: globalSemanticId, keywords: clusterKeywords });
        globalSubId++;
        globalSemanticId++;
      } else {
        const mainEmbeddings = mainIndices.map(i => embeddings[i]);
        const subK = Math.min(Math.max(2, Math.floor(mainIndices.length / 4)), 6);
        const localSubIds = kMeansClustering(mainEmbeddings, subK);

        const subClustersMap: Record<number, number[]> = {};
        localSubIds.forEach((subId, i) => {
          if (!subClustersMap[subId]) {
            subClustersMap[subId] = [];
          }
          subClustersMap[subId].push(mainIndices[i]);
        });

        for (const subIndices of Object.values(subClustersMap)) {
          const currentSubId = globalSubId;
          const subKeywords = subIndices.map(i => keywords[i]);

          for (const idx of subIndices) {
            subClusterIds[idx] = currentSubId;
          }
          labelTasks.push({ type: 'sub', id: currentSubId, keywords: subKeywords });

          if (subIndices.length < 8) {
            for (const idx of subIndices) {
              semanticClusterIds[idx] = globalSemanticId;
            }
            labelTasks.push({ type: 'semantic', id: globalSemanticId, keywords: subKeywords });
            globalSemanticId++;
          } else {
            const subEmbeddings = subIndices.map(i => embeddings[i]);
            const semK = Math.min(Math.max(2, Math.floor(subIndices.length / 3)), 4);
            const localSemIds = kMeansClustering(subEmbeddings, semK);

            const semClustersMap: Record<number, number[]> = {};
            localSemIds.forEach((semId, i) => {
              if (!semClustersMap[semId]) {
                semClustersMap[semId] = [];
              }
              semClustersMap[semId].push(subIndices[i]);
            });

            for (const semIndices of Object.values(semClustersMap)) {
              for (const idx of semIndices) {
                semanticClusterIds[idx] = globalSemanticId;
              }
              const semKeywords = semIndices.map(i => keywords[i]);
              labelTasks.push({ type: 'semantic', id: globalSemanticId, keywords: semKeywords });
              globalSemanticId++;
            }
          }

          globalSubId++;
        }
      }
    }

    const allLabels = await generateMultipleLabels(labelTasks, config.apiKey);

    const entities = config.extractEntities
      ? await extractEntities(keywords, config.apiKey)
      : new Array(keywords.length).fill('');

    const relevanceScores = config.businessContext
      ? await scoreRelevances(keywords, config.businessContext, config.apiKey)
      : new Array(keywords.length).fill('');

    const intents = await detectIntents(keywords, config.apiKey);

    const queryClasses = await detectQueryClasses(keywords, config.apiKey);

    const brands = await detectBrands(keywords, config.apiKey);

    const mainClusterLabels: Record<number, string> = {};
    const subClusterLabels: Record<number, string> = {};
    const semanticClusterLabels: Record<number, string> = {};

    labelTasks.forEach((task, index) => {
      if (task.type === 'main') {
        mainClusterLabels[task.id] = allLabels[index];
      } else if (task.type === 'sub') {
        subClusterLabels[task.id] = allLabels[index];
      } else {
        semanticClusterLabels[task.id] = allLabels[index];
      }
    });

    return new Response(
      JSON.stringify({
        main_cluster_ids: mainClusterIds,
        main_cluster_labels: mainClusterLabels,
        sub_cluster_ids: subClusterIds,
        sub_cluster_labels: subClusterLabels,
        semantic_cluster_ids: semanticClusterIds,
        semantic_cluster_labels: semanticClusterLabels,
        entities: entities,
        intents: intents,
        query_classes: queryClasses,
        brands: brands,
        relevance_scores: relevanceScores,
        total_main_clusters: Object.keys(mainClusterLabels).length,
        total_sub_clusters: Object.keys(subClusterLabels).length,
        total_semantic_clusters: Object.keys(semanticClusterLabels).length,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Clustering error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Onbekende fout opgetreden'
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});