// SPDX-License-Identifier: MIT
pragma solidity 0.8.37;

/// The Foundry cheatcodes these tests use, declared here so the suite needs no library.
interface Vm {
    function warp(uint256 timestamp) external;
    function prank(address sender) external;
    function expectRevert(bytes calldata revertData) external;
    function expectRevert() external;
    function expectEmit(bool checkTopic1, bool checkTopic2, bool checkTopic3, bool checkData, address emitter) external;
}

/// A plain ERC-20 standing in for USDC: six decimals, `transferFrom` and `transfer` return true or revert.
contract MockUSDC {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function burn(address from, uint256 amount) external {
        balanceOf[from] -= amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

/// CCTP V2's TokenMessengerV2 for the tests: pulls and burns the amount it is asked to, and records the call.
/// `takeLess` makes it pull one unit less than asked, to prove the contract refuses to keep a balance; `giveBack` makes
/// it pull the whole amount and send one unit back, so no allowance is left but the balance still moved.
contract MockTokenMessenger {
    MockUSDC public immutable usdc;
    bool public takeLess;
    bool public giveBack;
    uint256 public lastAmount;
    uint32 public lastDomain;
    bytes32 public lastRecipient;
    uint256 public lastMaxFee;
    uint32 public lastFinality;
    bytes32 public lastCaller;
    bytes public lastHook;

    constructor(MockUSDC usdc_) {
        usdc = usdc_;
    }

    function setTakeLess(bool value) external {
        takeLess = value;
    }

    function setGiveBack(bool value) external {
        giveBack = value;
    }

    function depositForBurnWithHook(
        uint256 amount,
        uint32 destinationDomain,
        bytes32 mintRecipient,
        address,
        bytes32 destinationCaller,
        uint256 maxFee,
        uint32 minFinalityThreshold,
        bytes calldata hookData
    ) external {
        uint256 pulled = takeLess ? amount - 1 : amount;
        usdc.transferFrom(msg.sender, address(this), pulled);
        if (giveBack) {
            usdc.transfer(msg.sender, 1);
            pulled -= 1;
        }
        usdc.burn(address(this), pulled);
        lastAmount = amount;
        lastDomain = destinationDomain;
        lastRecipient = mintRecipient;
        lastMaxFee = maxFee;
        lastFinality = minFinalityThreshold;
        lastCaller = destinationCaller;
        lastHook = hookData;
    }
}

/// Shared helpers: the cheatcode handle and a plain equality check that reverts with a message.
abstract contract TestBase {
    Vm internal constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function eq(uint256 a, uint256 b, string memory what) internal pure {
        if (a != b) revert(string.concat(what, ": values differ"));
    }

    function check(bool ok, string memory what) internal pure {
        if (!ok) revert(what);
    }
}
