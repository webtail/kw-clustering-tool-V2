#!/usr/bin/env python3
import argparse
import logging
import os
import sys
from pathlib import Path
from dotenv import load_dotenv

from keyword_clusterer import (
    EmbeddingGenerator,
    KeywordClusterer,
    ClusterLabelGenerator,
    FileHandler
)


def setup_logging(verbose: bool = False):
    level = logging.DEBUG if verbose else logging.INFO
    logging.basicConfig(
        level=level,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
        datefmt='%Y-%m-%d %H:%M:%S'
    )


def main():
    parser = argparse.ArgumentParser(
        description='Semantisch clusteren van zoekwoorden met AI embeddings',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog='''
Voorbeelden:
  %(prog)s input.csv output.csv
  %(prog)s keywords.xlsx results.xlsx --method hdbscan
  %(prog)s data.csv output.csv --clusters 10 --model text-embedding-3-large
  %(prog)s input.csv output.csv --verbose
        '''
    )

    parser.add_argument(
        'input_file',
        help='Input CSV of Excel bestand met een "query" kolom'
    )

    parser.add_argument(
        'output_file',
        help='Output CSV of Excel bestand voor resultaten'
    )

    parser.add_argument(
        '--method',
        choices=['kmeans', 'hdbscan'],
        default='kmeans',
        help='Clustering methode (default: kmeans)'
    )

    parser.add_argument(
        '--clusters',
        type=int,
        help='Aantal clusters voor K-means (automatisch bepaald indien niet opgegeven)'
    )

    parser.add_argument(
        '--min-cluster-size',
        type=int,
        default=5,
        help='Minimale cluster grootte voor HDBSCAN (default: 5)'
    )

    parser.add_argument(
        '--model',
        choices=['text-embedding-3-small', 'text-embedding-3-large'],
        default='text-embedding-3-small',
        help='OpenAI embedding model (default: text-embedding-3-small)'
    )

    parser.add_argument(
        '--batch-size',
        type=int,
        default=100,
        help='Batch grootte voor API calls (default: 100)'
    )

    parser.add_argument(
        '--verbose',
        '-v',
        action='store_true',
        help='Verbose logging'
    )

    args = parser.parse_args()

    setup_logging(args.verbose)
    logger = logging.getLogger(__name__)

    load_dotenv()
    api_key = os.getenv('OPENAI_API_KEY')

    if not api_key:
        logger.error("OPENAI_API_KEY niet gevonden. Voeg deze toe aan .env bestand of environment variables.")
        sys.exit(1)

    try:
        logger.info("=" * 60)
        logger.info("Keyword Clustering Tool")
        logger.info("=" * 60)

        logger.info("Stap 1: Inlezen bestand")
        df = FileHandler.read_file(args.input_file)
        keywords, original_df = FileHandler.extract_keywords(df)

        if len(keywords) < 2:
            logger.error("Minimaal 2 zoekwoorden nodig voor clustering")
            sys.exit(1)

        logger.info("\nStap 2: Genereren van embeddings")
        embedding_gen = EmbeddingGenerator(api_key=api_key, model=args.model)
        embeddings = embedding_gen.generate_embeddings(keywords, batch_size=args.batch_size)

        logger.info("\nStap 3: Clusteren van zoekwoorden")
        clusterer = KeywordClusterer(method=args.method)

        if args.method == 'kmeans':
            cluster_ids = clusterer.fit(embeddings, n_clusters=args.clusters)
        else:
            cluster_ids = clusterer.fit(embeddings, min_cluster_size=args.min_cluster_size)

        logger.info("\nStap 4: Genereren van cluster labels")
        label_gen = ClusterLabelGenerator(keywords, cluster_ids)
        cluster_labels = label_gen.generate_labels()

        logger.info("\nStap 5: Voorbereiden output")
        original_df['cluster_id'] = cluster_ids
        original_df['cluster_label'] = [cluster_labels[cid] for cid in cluster_ids]

        column_order = ['query', 'cluster_id', 'cluster_label']
        other_columns = [col for col in original_df.columns if col not in column_order]
        original_df = original_df[column_order + other_columns]

        logger.info("\nStap 6: Opslaan resultaten")
        FileHandler.write_file(original_df, args.output_file)

        logger.info("\n" + "=" * 60)
        logger.info("SAMENVATTING")
        logger.info("=" * 60)
        logger.info(f"Totaal zoekwoorden: {len(keywords)}")
        logger.info(f"Aantal clusters: {len(set(cluster_ids) - {-1})}")

        if -1 in cluster_ids:
            noise_count = list(cluster_ids).count(-1)
            logger.info(f"Noise points: {noise_count}")

        logger.info(f"\nResultaten opgeslagen in: {args.output_file}")
        logger.info("=" * 60)

        logger.info("\nClustering succesvol voltooid!")

    except FileNotFoundError as e:
        logger.error(f"Bestand niet gevonden: {e}")
        sys.exit(1)
    except ValueError as e:
        logger.error(f"Validatie fout: {e}")
        sys.exit(1)
    except Exception as e:
        logger.error(f"Onverwachte fout: {e}", exc_info=True)
        sys.exit(1)


if __name__ == '__main__':
    main()
