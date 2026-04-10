from backend.pipeline.backtesting import BacktestRunner, HistoricalRecord


def test_backtesting_runner():
    runner = BacktestRunner()
    result = runner.run(
        [
            HistoricalRecord("jd", "cv", "strong communication and strong technical signal", "HIRE"),
            HistoricalRecord("jd", "cv", "weak evidence", "REJECT"),
        ]
    )
    assert result["match_rate"] == "2/2"
