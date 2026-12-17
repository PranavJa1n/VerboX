import os
from functools import lru_cache

from openai import AzureOpenAI
from backend.judge.prompt import JUDGE_SYSTEM_PROMPT
from backend.judge.schema import VerdictOutput


@lru_cache
def client():
    return AzureOpenAI(
        api_version="2025-01-01-preview",
        azure_endpoint=os.environ["AZURE_OPENAI_ENDPOINT"],
        api_key=os.environ["AZURE_OPENAI_API_KEY_JD"],
        timeout=40,
        max_retries=1,
    )


def judge(prompt: str) -> VerdictOutput:
    response = client().chat.completions.parse(
        model=os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o"),
        messages=[
            {"role": "system", "content": JUDGE_SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ],
        temperature=0,
        max_tokens=1024,
        response_format=VerdictOutput,
    )
    verdict = response.choices[0].message.parsed
    if verdict is None:
        raise ValueError("No structured audit returned")
    return verdict
