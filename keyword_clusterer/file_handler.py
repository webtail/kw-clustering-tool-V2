import logging
import pandas as pd
from pathlib import Path
from typing import Tuple, List

logger = logging.getLogger(__name__)


class FileHandler:
    @staticmethod
    def read_file(file_path: str) -> pd.DataFrame:
        path = Path(file_path)

        if not path.exists():
            raise FileNotFoundError(f"File not found: {file_path}")

        logger.info(f"Reading file: {file_path}")

        if path.suffix.lower() == '.csv':
            df = pd.read_csv(file_path)
        elif path.suffix.lower() in ['.xlsx', '.xls']:
            df = pd.read_excel(file_path)
        else:
            raise ValueError(f"Unsupported file format: {path.suffix}. Use .csv, .xlsx, or .xls")

        if 'query' not in df.columns:
            raise ValueError("Input file must contain a 'query' column")

        df = df.dropna(subset=['query'])

        logger.info(f"Successfully read {len(df)} rows")
        logger.info(f"Columns found: {', '.join(df.columns.tolist())}")

        return df

    @staticmethod
    def write_file(df: pd.DataFrame, output_path: str):
        path = Path(output_path)

        path.parent.mkdir(parents=True, exist_ok=True)

        logger.info(f"Writing results to: {output_path}")

        if path.suffix.lower() == '.csv':
            df.to_csv(output_path, index=False)
        elif path.suffix.lower() in ['.xlsx', '.xls']:
            df.to_excel(output_path, index=False)
        else:
            raise ValueError(f"Unsupported output format: {path.suffix}. Use .csv or .xlsx")

        logger.info(f"Successfully wrote {len(df)} rows to {output_path}")

    @staticmethod
    def extract_keywords(df: pd.DataFrame) -> Tuple[List[str], pd.DataFrame]:
        keywords = df['query'].tolist()

        logger.info(f"Extracted {len(keywords)} keywords")

        return keywords, df
